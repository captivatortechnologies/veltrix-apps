import { analyzeRelationships } from '../src/tools/relationships';
import { VeltrixApiError, VeltrixClient } from '../src/veltrix-client';

const uuid = (n: number) => '00000000-0000-4000-8000-' + n.toString().padStart(12, '0');
const [a, b, c, d, unrelated, missing] = [1, 2, 3, 4, 5, 6].map(uuid);
const scope = { appId: 'microsoft-entra-id', environmentId: uuid(9) };
const node = (id: string) => ({ id, name: 'Canvas ' + id.slice(-2), type: 'groups', status: 'DRAFT', sections: ['private'] });
const edge = (from: string, to: string) => ({ from, to, field: 'groupId', value: 'private' });
function graph() {
  return {
    nodes: [d, c, b, a, unrelated].map(node),
    edges: [edge(d, b), edge(d, c), edge(b, a), edge(c, a), { ...edge(c, a), field: 'groupIds' }],
    order: [unrelated, a, c, b, d], blocked: [] as string[],
  };
}

function setup(body: unknown = graph()) {
  const client = new VeltrixClient('https://example.invalid', 'vltx_fixture');
  const get = jest.spyOn(client, 'get').mockResolvedValue(body);
  const run = (args: Partial<Parameters<typeof analyzeRelationships>[1]> = {}) =>
    analyzeRelationships(client, { ...scope, ...args });
  return { get, run };
}

describe('Saved configuration relationships', () => {
  it('preserves the platform order and includes only the target and its prerequisites', async () => {
    const { get, run } = setup();
    const result = await run({ canvasId: d });
    expect(get.mock.calls).toEqual([
      ['/api/apps/microsoft-entra-id/relationships', { environmentId: scope.environmentId }],
    ]);
    expect(result).toMatchObject({
      view: 'plan', reviewOnly: true, total: 4, ordered: 4, held: 0, cycleThroughTarget: false,
      target: { canvasId: d, configTypeId: 'groups', status: 'DRAFT' },
      items: [a, c, b, d].map((canvasId, index) => ({ canvasId, position: index + 1, hold: null })),
    });
    expect(JSON.stringify(result)).not.toContain('private');
    expect(JSON.stringify(result)).not.toContain(unrelated);
  });

  it('excludes downstream dependents from the plan and reports them separately by distance', async () => {
    const { run } = setup();
    expect(await run({ canvasId: a })).toMatchObject({ total: 1, items: [{ canvasId: a, position: 1 }] });
    expect(await run({ canvasId: a, view: 'impact' })).toMatchObject({
      direct: 2, total: 3,
      items: [
        { canvasId: b, viaCanvasId: a, distance: 1 },
        { canvasId: c, viaCanvasId: a, distance: 1 },
        { canvasId: d, viaCanvasId: b, distance: 2, field: 'groupId' },
      ],
    });
    expect(await run({ canvasId: d, view: 'dependencies', limit: 2, page: 2 })).toMatchObject({
      direct: 2, total: 3, nextPage: null, items: [{ canvasId: a, viaCanvasId: b, distance: 2 }],
    });
  });

  it('keeps multiple reference fields for direct links while stripping extra properties', async () => {
    const { run } = setup();
    const result = await run({ view: 'links', canvasId: c });
    expect(result.items).toEqual([
      { from: d, to: c, field: 'groupId' },
      { from: c, to: a, field: 'groupId' },
      { from: c, to: a, field: 'groupIds' },
    ]);
    expect(JSON.stringify(result)).not.toContain('private');
  });

  it('keeps blocked configurations and unranked cycle members out of numbered positions', async () => {
    const { run } = setup({
      nodes: [a, b, c, d].map(node), edges: [edge(a, b), edge(b, a), edge(c, b)], order: [d], blocked: [c],
    });
    expect(await run({ limit: 2 })).toMatchObject({
      nextPage: 2, total: 4, held: 3, ordered: 1,
      items: [{ canvasId: d, position: 1 }, { canvasId: a, position: null, hold: 'not_ordered' }],
    });
    expect(await run({ limit: 2, page: 2 })).toMatchObject({
      nextPage: null, held: 3, items: [{ canvasId: b, position: null }, { canvasId: c, position: null, hold: 'blocked' }],
    });
    expect(await run({ canvasId: a, view: 'impact' })).toMatchObject({
      cycleThroughTarget: true, total: 2, items: [{ canvasId: b }, { canvasId: c }],
    });
    expect(await run({ canvasId: b })).toMatchObject({ cycleThroughTarget: true, held: 2, ordered: 0 });
  });

  it('handles a self-reference, an inaccessible prerequisite and an empty environment', async () => {
    const { run } = setup({ nodes: [node(a), node(b)], edges: [edge(a, a)], order: [], blocked: [a, b] });
    expect(await run({ canvasId: a, view: 'dependencies' })).toMatchObject({ cycleThroughTarget: true, total: 0 });
    expect(await run({ canvasId: b })).toMatchObject({ held: 1, ordered: 0, items: [{ hold: 'blocked' }] });
    const empty = setup({ nodes: [], edges: [], order: [], blocked: [] });
    expect(await empty.run()).toMatchObject({ items: [], total: 0, held: 0, nextPage: null });
  });

  it.each([
    { order: [a, b, b, d] },
    { order: [d, b, c, a] },
    { order: [a, b, c, d, missing] },
    { order: [a, c, d], blocked: [b] },
    { blocked: [missing] },
    { blocked: [a] },
    { nodes: [...graph().nodes, node(a)] },
    { edges: [edge(a, missing)] },
    { edges: [edge(missing, b)] },
    { edges: [edge(a, b), edge(b, a)] },
    { appId: 'other' },
    { environmentId: missing },
    { partial: true },
    { truncated: true },
  ])('rejects inconsistent, out-of-scope or partial graph %#', async (changes) => {
    const { run } = setup({ ...graph(), ...changes });
    await expect(run()).rejects.toThrow(/inconsistent/);
  });

  it('does not fetch canvas contents or guess unknown targets or hidden links', async () => {
    const { get, run } = setup();
    await expect(run({ canvasId: missing, view: 'impact' })).rejects.toThrow(/unavailable/);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 404, 429, 500])('returns scoped error %i without upstream details or a fallback', async (status) => {
    const { get, run } = setup();
    get.mockRejectedValueOnce(VeltrixApiError.from(status, { error: 'private' }));
    const request = run();
    await expect(request).rejects.toMatchObject({ status });
    await expect(request).rejects.not.toThrow(/private/);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not return a truncated plan', async () => {
    const before = process.env.VELTRIX_MCP_MAX_RESULT_CHARS;
    try {
      process.env.VELTRIX_MCP_MAX_RESULT_CHARS = '150';
      await expect(setup().run()).rejects.toThrow(/Reduce limit/);
    } finally {
      if (before === undefined) delete process.env.VELTRIX_MCP_MAX_RESULT_CHARS;
      else process.env.VELTRIX_MCP_MAX_RESULT_CHARS = before;
    }
  });
});
