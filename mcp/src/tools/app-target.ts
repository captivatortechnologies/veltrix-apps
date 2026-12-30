import { z } from 'zod';
import type { VeltrixClient } from '../veltrix-client';

export const appSlug = z.string()
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .refine((value) => !z.guid().safeParse(value).success, 'Use the manifest appId, not a database UUID')
  .describe('Exact manifest appId, for example "microsoft-entra-id" (see veltrix_resolve_app)');

export const configId = z.string()
  .regex(/^[a-z0-9][a-z0-9_-]*$/)
  .describe('Exact configuration type ID within this app, for example "groups"');

const appSummary = z.object({ appId: appSlug, name: z.string(), enabled: z.boolean() });
const appDetail = appSummary.extend({
  configurationTypes: z.array(z.object({ id: configId, name: z.string() })),
});

export async function readApp(client: VeltrixClient, appId: string) {
  const response = await client.get('/api/apps/' + encodeURIComponent(appId));
  const detail = appDetail.safeParse(response);
  if (!detail.success || detail.data.appId !== appId) {
    throw new Error('App details did not match the requested manifest appId. Refresh the app catalog.');
  }
  return detail.data;
}

function words(input: string): string[] {
  return input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Match whole words so "Entra" cannot accidentally resolve to "Sophos Central".
// Prefer exact manifest IDs, then exact display names, then token matches.
function matches<T extends { name: string }>(rows: T[], query: string, id: (row: T) => string): T[] {
  const search = query.toLowerCase();
  const exactId = rows.filter((row) => id(row) === search);
  if (exactId.length) return exactId;
  const exactName = rows.filter((row) => row.name.toLowerCase() === search);
  if (exactName.length) return exactName;
  const terms = words(query);
  if (!terms.length) return [];
  return rows.filter((row) => {
    const tokens = new Set(words(id(row) + ' ' + row.name));
    return terms.every((term) => tokens.has(term));
  });
}

export async function resolveApp(client: VeltrixClient, query: string, configTypeQuery?: string) {
  if (!words(query).length) throw new Error('Enter an app name or manifest appId.');
  const response = z.array(appSummary).safeParse(await client.get('/api/apps'));
  if (!response.success) throw new Error('The Veltrix app catalog returned invalid app identities.');
  const candidates = matches(response.data, query, (row) => row.appId);
  if (candidates.length !== 1) {
    return { status: candidates.length ? 'ambiguous' : 'no_match', candidates };
  }

  const app = await readApp(client, candidates[0].appId);
  const types = configTypeQuery
    ? matches(app.configurationTypes, configTypeQuery, (row) => row.id)
    : app.configurationTypes;
  const status = !app.enabled ? 'disabled'
    : !configTypeQuery || types.length === 1 ? 'resolved'
    : types.length ? 'ambiguous_type' : 'no_type_match';
  return {
    status,
    appId: app.appId,
    name: app.name,
    enabled: app.enabled,
    ...(configTypeQuery && types.length === 1 ? { configTypeId: types[0].id } : {}),
    configurationTypes: types.map(({ id, name }) => ({ configTypeId: id, name })),
  };
}

/** Resolve aliases before filtering or writing. */
export function canvasTarget(args: Record<string, unknown>) {
  const { appId, configTypeId, toolType, entityType, ...rest } = args;
  if (appId !== undefined && toolType !== undefined && appId !== toolType) {
    throw new Error('Conflicting appId and toolType. Supply one exact appId.');
  }
  if (configTypeId !== undefined && entityType !== undefined && configTypeId !== entityType) {
    throw new Error('Conflicting configTypeId and entityType. Supply one exact configTypeId.');
  }
  return { ...rest, toolType: appId ?? toolType, entityType: configTypeId ?? entityType };
}

export async function assertDraftTarget(client: VeltrixClient, toolType: string, entityType: string) {
  const app = await readApp(client, toolType);
  if (!app.enabled) throw new Error('This app is disabled for the current tenant.');
  if (app.configurationTypes.filter((type) => type.id === entityType).length !== 1) {
    throw new Error('The configTypeId must identify exactly one configuration type in the selected app.');
  }
}

export async function createDraft(client: VeltrixClient, args: Record<string, unknown>) {
  const body = canvasTarget(args);
  const { toolType, entityType } = body;
  if (typeof toolType !== 'string' || typeof entityType !== 'string') {
    throw new Error('Creating a draft requires both appId and configTypeId. Use veltrix_resolve_app to find them.');
  }
  await assertDraftTarget(client, toolType, entityType);
  // Main and Community validate appId/configTypeId on the server. Older
  // APIs still require toolType/entityType. Send one request with identical pairs.
  return client.post('/api/configuration-canvas', { ...body, appId: toolType, configTypeId: entityType });
}
