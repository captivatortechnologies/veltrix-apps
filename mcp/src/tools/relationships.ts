import { z } from 'zod';
import { VeltrixApiError, type VeltrixClient } from '../veltrix-client';
import { appSlug, configId } from './app-target';
import { CANVAS_STATUSES } from './canvases';
import { maxResultChars, uuid } from './helpers';

export const relationshipInput = {
  appId: appSlug,
  environmentId: uuid('Environment ID from veltrix_list_environments'),
  canvasId: uuid('Saved canvas ID from veltrix_list_canvases. Required for impact and dependencies.').optional(),
  view: z.enum(['plan', 'dependencies', 'impact', 'links']).optional()
    .describe('plan orders prerequisites first. dependencies follows prerequisites. impact follows dependents. links lists individual references.'),
  page: z.int().min(1).max(100000).optional().describe('Page number, starting at 1'),
  limit: z.int().min(1).max(30).optional().describe('Rows per page, default 15'),
};

const input = z.object(relationshipInput);
type Request = z.infer<typeof input>;
const id = z.guid().toLowerCase();
const label = z.string().min(1).max(512).regex(/^[^\u0000-\u001f\u007f]+$/);
const graphSchema = z.object({
  appId: appSlug.optional(),
  environmentId: id.optional(),
  nodes: z.array(z.object({ id, name: label, type: configId.max(128), status: z.enum(CANVAS_STATUSES) })),
  edges: z.array(z.object({ from: id, to: id, field: label })),
  order: z.array(id),
  blocked: z.array(id),
  truncated: z.literal(false).optional(),
  partial: z.literal(false).optional(),
});
type Graph = z.infer<typeof graphSchema>;
type Edge = Graph['edges'][number];

function invalid(): never {
  throw new Error('Incomplete or inconsistent relationship data. Refresh the graph before planning changes.');
}

// Treat only the API's scoped graph as authoritative. Never fetch missing IDs
// individually or infer references by searching saved field values.
function indexGraph(graph: Graph) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const positions = new Map(graph.order.map((key, index) => [key, index]));
  const blocked = new Set(graph.blocked);
  if (nodes.size !== graph.nodes.length || positions.size !== graph.order.length ||
      blocked.size !== graph.blocked.length || graph.order.some((key) => !nodes.has(key)) ||
      graph.blocked.some((key) => !nodes.has(key) || positions.has(key))) invalid();

  const dependencies = new Map<string, Edge[]>();
  const dependents = new Map<string, Edge[]>();
  for (const edge of graph.edges) {
    const { from, to } = edge;
    if (!nodes.has(from) || !nodes.has(to)) invalid();
    // An ordered dependent must have every prerequisite earlier in the plan.
    if (positions.has(from) && (!positions.has(to) || positions.get(to)! >= positions.get(from)!)) invalid();
    if (!dependencies.has(from)) dependencies.set(from, []);
    if (!dependents.has(to)) dependents.set(to, []);
    dependencies.get(from)!.push(edge);
    dependents.get(to)!.push(edge);
  }

  function describe(key: string) {
    const { name, type, status } = nodes.get(key)!;
    const hold = blocked.has(key) ? 'blocked' : positions.has(key) ? null : 'not_ordered';
    return { canvasId: key, name, configTypeId: type, status, hold };
  }

  // Iterative breadth-first traversal returns one shortest path per node.
  // Include a cycle flag without repeating the target as its own dependency.
  function walk(start: string, impact: boolean) {
    const adjacency = impact ? dependents : dependencies;
    const queue = [{ key: start, distance: 0 }];
    const seen = new Set([start]);
    const rows = [];
    let cycleThroughTarget = false;
    for (const { key, distance } of queue) {
      for (const edge of adjacency.get(key) ?? []) {
        const next = impact ? edge.from : edge.to;
        if (next === start) cycleThroughTarget = true;
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push({ key: next, distance: distance + 1 });
        rows.push({ ...describe(next), distance: distance + 1, viaCanvasId: key, field: edge.field });
      }
    }
    return { seen, rows, cycleThroughTarget };
  }

  return { nodes, positions, describe, walk };
}

export async function analyzeRelationships(client: VeltrixClient, args: Request) {
  const { appId, environmentId, canvasId, view = 'plan', page = 1, limit = 15 } = input.parse(args);
  const target = canvasId?.toLowerCase();
  if ((view === 'dependencies' || view === 'impact') && !target) {
    throw new Error('Select a saved canvasId to analyze dependencies or impact.');
  }

  const raw = await client.get('/api/apps/' + encodeURIComponent(appId) + '/relationships', { environmentId })
    .catch((error) => {
      if (error instanceof VeltrixApiError) {
        throw VeltrixApiError.from(error.status, { error: 'Relationship graph unavailable for this app and environment' });
      }
      throw new Error('Unable to read the relationship graph.');
    });
  const result = graphSchema.safeParse(raw);
  if (!result.success) invalid();
  const graph = result.data;
  if ((graph.appId && graph.appId !== appId) ||
      (graph.environmentId && graph.environmentId !== environmentId.toLowerCase())) invalid();
  const { nodes, positions, describe, walk } = indexGraph(graph);
  if (target && !nodes.has(target)) throw new Error('Canvas unavailable in this app and environment.');

  const header = {
    appId, environmentId, view, target: target ? describe(target) : undefined,
    scope: 'Visible saved configurations only. Review references and approvals before changes. This analysis performs no writes or vendor checks.',
  };
  function output(rows: unknown[], summary: Record<string, unknown>) {
    const start = (page - 1) * limit;
    const response = {
      ...header, ...summary, total: rows.length, page, limit,
      nextPage: start + limit < rows.length ? page + 1 : null,
      items: rows.slice(start, start + limit),
    };
    if (JSON.stringify(response, null, 2).length > maxResultChars()) {
      throw new Error('Relationship result exceeds the configured size. Reduce limit or increase VELTRIX_MCP_MAX_RESULT_CHARS.');
    }
    return response;
  }

  if (view === 'links') {
    const edges = graph.edges.filter(({ from, to }) => !target || from === target || to === target);
    return output(edges, { direction: 'from depends on to through field' });
  }
  const traversal = target ? walk(target, view === 'impact') : undefined;
  if (traversal && view !== 'plan') {
    return output(traversal.rows, {
      cycleThroughTarget: traversal.cycleThroughTarget,
      direct: traversal.rows.filter(({ distance }) => distance === 1).length,
      direction: view === 'impact' ? 'Potentially affected dependents' : 'Required prerequisites',
    });
  }

  const selected = traversal?.seen ?? new Set(nodes.keys());
  const ordered = graph.order.filter((key) => selected.has(key));
  const held = [...selected].filter((key) => !positions.has(key));
  const items = [...ordered, ...held].map((key, index) => ({
    ...describe(key), position: index < ordered.length ? index + 1 : null,
  }));
  return output(items, {
    reviewOnly: true,
    ordered: ordered.length, held: held.length,
    cycleThroughTarget: traversal?.cycleThroughTarget,
    guidance: 'Review numbered items in order. Resolve every hold before proceeding. Positions convey no deployment authorization.',
  });
}
