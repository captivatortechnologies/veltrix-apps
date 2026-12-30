import { z } from 'zod';
import { VeltrixApiError, type VeltrixClient } from '../veltrix-client';
import { readApp } from './app-target';

type State = 'matched' | 'unverified' | 'review' | 'internal' | 'deprecated';
interface Route {
  route: string;
  state: State;
  source?: string;
  template?: string;
  configs: string[];
}
interface VendorTest {
  status: 'passed' | 'incomplete';
  recorded: string;
  version: string;
  steps: string[];
  runners: Record<'Main' | 'Community', string[]>;
  blocked?: string;
}
interface AppEvidence {
  types: string[];
  routes: Route[];
  nonHttp: Record<string, { transport: 'grpc' | 'gmp' | 'database' | 'blocked'; operation: string; detail: string }>;
  live: Record<string, VendorTest>;
}
interface Snapshot {
  recorded: string;
  offlineLifecycleRecorded: string;
  editionsCompared: boolean;
  sources: Record<string, string>;
  apps: Record<string, AppEvidence>;
}

// Kept outside dist so development and the packaged executable read the same snapshot.
const snapshot: Snapshot = require('../../data/endpoint-evidence.json');

function routeSummary(routes: Route[]) {
  const totals = { matched: 0, unverified: 0, review: 0, internal: 0, deprecated: 0 };
  for (const route of routes) totals[route.state]++;
  return { total: routes.length, ...totals };
}

function configurationSummary(evidence: AppEvidence, visible: Set<string>, routes: Route[]) {
  const traced = new Set(routes.flatMap((r) => r.configs));
  const counts = { http: 0, nonHttp: 0, blocked: 0, untraced: 0, missingFromSnapshot: 0 };
  const vendorTests = { passed: 0, incomplete: 0, unrecorded: 0 };
  for (const id of visible) {
    if (!evidence.types.includes(id)) {
      counts.missingFromSnapshot++;
      continue;
    }
    const other = Object.hasOwn(evidence.nonHttp, id) ? evidence.nonHttp[id] : undefined;
    if (traced.has(id)) counts.http++;
    else if (other?.transport === 'blocked') counts.blocked++;
    else if (other) counts.nonHttp++;
    else counts.untraced++;
    const state = Object.hasOwn(evidence.live, id) ? evidence.live[id].status : 'unrecorded';
    vendorTests[state]++;
  }
  return { configurationCount: visible.size, coverage: counts, vendorTests };
}

export const gapFilters = ['unmatched_routes', 'no_vendor_test', 'either'] as const;
export const vendorFilters = ['recorded', 'passed', 'incomplete', 'blocked'] as const;
export const vendorChecks = ['rollback_verified', 'drift_after_change', 'both_edition_runners'] as const;
type VendorCheck = typeof vendorChecks[number];
export const maxEvidenceResults = 20;
type GapFilter = typeof gapFilters[number];
type VendorFilter = typeof vendorFilters[number];
interface EvidenceOptions {
  gap?: GapFilter;
  vendorResult?: VendorFilter;
  requiredChecks?: VendorCheck[];
  recordedBefore?: string;
  limit?: number;
  afterConfigTypeId?: string;
}

// Both editions enforce hasAppPermission(resource, read) on each template.
// An app-level catalog entry alone does not confer configuration access.
async function requireTemplateAccess(client: VeltrixClient, appId: string, configTypeId: string) {
  const path = '/api/apps/' + encodeURIComponent(appId) + '/config-types/' + encodeURIComponent(configTypeId);
  const template = z.object({ toolType: z.literal(appId), entityType: z.literal(configTypeId) });
  if (!template.safeParse(await client.get(path + '/canvas')).success) {
    throw new Error('The accessible template does not match the requested app and configuration type.');
  }
}

async function canListEvidence(client: VeltrixClient, appId: string, id: string) {
  try {
    await requireTemplateAccess(client, appId, id);
    return true;
  } catch (error) {
    if (error instanceof VeltrixApiError) {
      if (error.status === 403 || error.status === 404) return false;
      // The upstream detail or timeout URL may contain an unauthorized type ID.
      throw VeltrixApiError.from(error.status, { error: 'Unable to check configuration access' });
    }
    throw new Error('Unable to verify the requested configuration access.');
  }
}

function gapCandidates(evidence: AppEvidence, ids: string[], gap: GapFilter) {
  const unmatched = new Map<string, number>();
  for (const route of evidence.routes) {
    if (route.state === 'matched') continue;
    for (const id of route.configs) unmatched.set(id, (unmatched.get(id) ?? 0) + 1);
  }
  const candidates = [];
  for (const configTypeId of ids) {
    const unmatchedRoutes = unmatched.get(configTypeId) ?? 0;
    const vendorTestStatus = Object.hasOwn(evidence.live, configTypeId)
      ? evidence.live[configTypeId].status : 'unrecorded';
    const hasGap = (gap !== 'no_vendor_test' && unmatchedRoutes > 0) ||
      (gap !== 'unmatched_routes' && vendorTestStatus === 'unrecorded');
    if (hasGap) candidates.push({ configTypeId, unmatchedRoutes, vendorTestStatus });
  }
  return candidates;
}

// Only explicit, successful observations in a completed vendor run qualify.
// A clean baseline is not evidence of detecting a subsequent change.
function passedChecks(run: VendorTest): VendorCheck[] {
  const passed: VendorCheck[] = [];
  if (run.status !== 'passed' || run.blocked) return passed;
  const { steps, runners } = run;
  const both = (check: string) => runners.Main.includes(check) && runners.Community.includes(check);
  const deploy = steps.indexOf('Deploy');
  const rollback = steps.indexOf('Roll back', deploy + 1);
  if (deploy >= 0 && rollback > deploy &&
      ['Verify removal', 'Verify restoration'].some((step) => steps.includes(step, rollback + 1))) {
    passed.push('rollback_verified');
  }
  const detected = ['Drift detected', 'Detect change', 'Detect removal', 'Detect restored value'];
  if (deploy >= 0 && detected.some((step) => steps.includes(step, deploy + 1)) &&
      both('driftDetect') && both('driftAfterChange')) {
    passed.push('drift_after_change');
  }
  if (['validate', 'getStatus', 'healthCheck', 'driftDetect'].every(both)) {
    passed.push('both_edition_runners');
  }
  return passed;
}

function vendorCandidates(
  evidence: AppEvidence,
  ids: string[],
  filter: VendorFilter,
  recordedBefore?: string,
  requiredChecks: VendorCheck[] = [],
) {
  const cutoff = recordedBefore ? Date.parse(recordedBefore) : Infinity;
  const candidates = [];
  for (const configTypeId of ids) {
    if (!Object.hasOwn(evidence.live, configTypeId)) continue;
    const { status, version, recorded, blocked } = evidence.live[configTypeId];
    if (Date.parse(recorded) >= cutoff) continue;
    // A license block is a subset of incomplete vendor runs, independent
    // of blocked offline transport observations in evidence.nonHttp.
    if (filter === 'blocked') {
      if (!blocked || status !== 'incomplete') continue;
    } else if (filter !== 'recorded' && filter !== status) continue;
    const checks = passedChecks(evidence.live[configTypeId]);
    if (!requiredChecks.every((check) => checks.includes(check))) continue;
    candidates.push({ configTypeId, status, version, recorded, passedChecks: checks, ...(blocked ? { blocked } : {}) });
  }
  return candidates;
}

async function permittedPage<T extends { configTypeId: string }>(
  client: VeltrixClient,
  appId: string,
  candidates: T[],
  limit = 10,
) {
  // Check only candidates. Look ahead by one permitted item so denied types
  // cannot affect the cursor or appear in totals. Never cache grants across calls.
  const rows: T[] = [];
  for (let offset = 0; offset < candidates.length && rows.length <= limit;) {
    const batch = candidates.slice(offset, offset + Math.min(4, limit + 1 - rows.length));
    const allowed = await Promise.all(batch.map((row) => canListEvidence(client, appId, row.configTypeId)));
    rows.push(...batch.filter((_, index) => allowed[index]));
    offset += batch.length;
  }
  return {
    items: rows.slice(0, limit),
    nextAfterConfigTypeId: rows.length > limit ? rows[limit - 1].configTypeId : null,
    details: 'Only readable types in the snapshot are listed. Use configTypeId alone with appId to inspect a result.',
  };
}

export async function endpointEvidence(
  client: VeltrixClient,
  appId: string,
  configTypeId?: string,
  options: EvidenceOptions = {},
) {
  const { gap, vendorResult, requiredChecks, recordedBefore, limit, afterConfigTypeId } = options;
  if ([gap, vendorResult, configTypeId].filter(Boolean).length > 1) {
    throw new Error('Use gap, vendorResult or configTypeId separately.');
  }
  if (requiredChecks !== undefined && (vendorResult !== 'passed' || !requiredChecks.length ||
      new Set(requiredChecks).size !== requiredChecks.length)) {
    throw new Error('Use requiredChecks with vendorResult "passed" and supply distinct checks.');
  }
  if (recordedBefore !== undefined && (!vendorResult || !z.iso.datetime().safeParse(recordedBefore).success)) {
    throw new Error('Use recordedBefore with vendorResult and supply a UTC timestamp.');
  }
  if (!gap && !vendorResult && (limit !== undefined || afterConfigTypeId !== undefined)) {
    throw new Error('Supply gap or vendorResult when using limit or afterConfigTypeId.');
  }
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > maxEvidenceResults)) {
    throw new Error('Invalid evidence page limit.');
  }
  const app = await readApp(client, appId);
  if (!app.enabled) throw new Error('This app is disabled for the current tenant.');
  if (!Object.hasOwn(snapshot.apps, appId)) throw new Error('This app has no packaged endpoint review.');
  const evidence = snapshot.apps[appId];
  const visible = new Set(app.configurationTypes.map(({ id }) => id));
  if (visible.size !== app.configurationTypes.length) throw new Error('Duplicate configuration IDs in the tenant catalog.');
  const header = {
    appId,
    recorded: snapshot.recorded,
    scope: 'Offline method and path comparisons. Recorded vendor tests cover a configuration as a whole. This lookup checks Veltrix access only and never contacts the vendor.',
    provenance: {
      source: 'packaged_snapshot',
      apiReviewRecorded: snapshot.recorded,
      offlineLifecycleRecorded: snapshot.offlineLifecycleRecorded,
      editionsCompared: snapshot.editionsCompared,
      vendorTestScope: 'configuration',
      currentTenantVendorCheck: 'not_run',
    },
  };

  const pageIds = () => evidence.types.filter((id) => visible.has(id) && id > (afterConfigTypeId ?? '')).sort();
  if (vendorResult) {
    const candidates = vendorCandidates(evidence, pageIds(), vendorResult, recordedBefore, requiredChecks);
    const { items, ...page } = await permittedPage(client, appId, candidates, limit);
    return { ...header, ...page, vendorResult, requiredChecks, recordedBefore, vendorRuns: items };
  }
  if (gap) {
    const { items, ...page } = await permittedPage(client, appId, gapCandidates(evidence, pageIds(), gap), limit);
    return { ...header, ...page, gap, gaps: items };
  }

  if (!configTypeId) {
    // App details authorize discovery. Keep individual paths and source URLs
    // behind the more specific configuration-type permission below.
    const routes = evidence.routes.filter((r) => r.configs.some((id) => visible.has(id)));
    return {
      ...header,
      ...configurationSummary(evidence, visible, routes),
      offlineHttp: routeSummary(routes),
      details: 'Use gap to find missing evidence, vendorResult to list recorded tests or configTypeId for paths and references.',
    };
  }

  if (!visible.has(configTypeId)) throw new Error('Unknown configuration type for this app.');
  if (!evidence.types.includes(configTypeId)) throw new Error('This configuration has no packaged endpoint review.');
  await requireTemplateAccess(client, appId, configTypeId);

  const routes = evidence.routes.filter((r) => r.configs.includes(configTypeId));
  const nonHttp = Object.hasOwn(evidence.nonHttp, configTypeId) ? evidence.nonHttp[configTypeId] : undefined;
  const run = Object.hasOwn(evidence.live, configTypeId) ? evidence.live[configTypeId] : undefined;
  const vendorTest = run ? { ...run, passedChecks: passedChecks(run) } : { status: 'unrecorded' };
  const coverage = routes.length ? 'http' : nonHttp?.transport === 'blocked' ? 'blocked' : nonHttp ? 'nonHttp' : 'untraced';
  return {
    ...header,
    configTypeId,
    coverage,
    offlineHttp: routeSummary(routes),
    routes: routes.map(({ route, state, source, template }) => ({
      request: route, state, referenceTemplate: template ?? null, referenceUrl: source ? snapshot.sources[source] : null,
    })),
    nonHttp,
    vendorTest,
  };
}
