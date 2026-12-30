import { VeltrixApiError, VeltrixClient } from '../src/veltrix-client';
import { endpointEvidence } from '../src/tools/endpoint-evidence';

jest.mock('../data/endpoint-evidence.json', () => ({
  recorded: '2026-12-01T00:00:00Z',
  offlineLifecycleRecorded: '2026-11-15T00:00:00Z',
  editionsCompared: true,
  sources: { vendor: 'https://vendor.example/spec' },
  apps: {
    review: (() => {
      const basic = ['validate', 'getStatus', 'healthCheck', 'driftDetect'];
      const all = [...basic, 'driftAfterChange'];
      const steps = ['Validate', 'Deploy', 'Read back', 'Health', 'Detect change', 'Roll back', 'Verify restoration'];
      const recorded = { status: 'passed', recorded: '2026-11-01T00:00:00Z', version: '1', steps,
        runners: { Main: all, Community: all } };
      const live = {
        baseline: { ...recorded, steps: steps.filter((step) => step !== 'Detect change'),
          runners: { Main: basic, Community: basic } },
        blocked: { ...recorded, status: 'incomplete', blocked: 'ml-license' },
        denied: recorded,
        empty: { ...recorded, runners: { Main: [], Community: [] } },
        incomplete: { ...recorded, status: 'incomplete' },
        missing: { ...recorded, runners: { Main: all, Community: basic } },
        nochange: { ...recorded, steps: steps.map((step) => step === 'Detect change' ? 'Verify clean' : step) },
        partial: { ...recorded, runners: { Main: ['driftDetect', 'driftAfterChange'], Community: all } },
        removal: { ...recorded, steps: [...steps.slice(0, 4), 'Roll back', 'Verify removal', 'Detect removal'] },
        restoration: recorded,
        reversed: { ...recorded, steps: [...steps.slice(0, 4), 'Verify restoration', 'Roll back'],
          runners: { Main: [], Community: [] } },
      };
      return { types: [...Object.keys(live), 'unrecorded'], routes: [], nonHttp: {}, live };
    })(),
    example: {
      types: ['groups', 'roles', 'backup', 'blocked', 'untraced', 'hidden'],
      routes: [
        { route: 'GET /groups', template: '/groups', state: 'matched', source: 'vendor', configs: ['groups'] },
        { route: 'GET /shared', state: 'unverified', configs: ['groups', 'roles'] },
        { route: 'GET /hidden', state: 'internal', source: 'vendor', configs: ['hidden'] },
      ],
      nonHttp: {
        backup: { transport: 'grpc', operation: 'List', detail: 'Observed gRPC' },
        blocked: { transport: 'blocked', operation: 'Read', detail: 'Requires a tenant' },
      },
      live: {
        hidden: { status: 'incomplete', recorded: '2026-10-15T00:00:00Z', version: 'private',
          steps: ['Validate'], runners: { Main: [], Community: [] } },
        groups: { status: 'incomplete', recorded: '2026-11-01T00:00:00Z', version: '1', blocked: 'ml-license', steps: ['Validate'], runners: { Main: [], Community: [] } },
        backup: { status: 'passed', recorded: '2026-11-01T00:00:00Z', version: '1',
          steps: ['Validate', 'Deploy', 'Read back', 'Health', 'Roll back', 'Verify removal'],
          runners: { Main: ['validate', 'healthCheck'], Community: ['validate'] } },
      },
    },
  },
}));

const example = {
  appId: 'example',
  name: 'Example',
  enabled: true,
  configurationTypes: ['groups', 'roles', 'backup', 'blocked', 'untraced', 'new'].map((id) => ({ id, name: id })),
};

function setup(record = example) {
  const client = new VeltrixClient('https://example.invalid', 'vltx_fixture');
  const get = jest.spyOn(client, 'get').mockResolvedValueOnce(record);
  return { client, get };
}

describe('Packaged endpoint evidence', () => {
  it('counts shared routes once and limits app summaries to the current catalog', async () => {
    const { client, get } = setup();
    const result = await endpointEvidence(client, 'example');
    expect(result).toMatchObject({
      appId: 'example',
      recorded: '2026-12-01T00:00:00Z',
      provenance: {
        source: 'packaged_snapshot', apiReviewRecorded: '2026-12-01T00:00:00Z',
        offlineLifecycleRecorded: '2026-11-15T00:00:00Z', editionsCompared: true,
        vendorTestScope: 'configuration', currentTenantVendorCheck: 'not_run',
      },
      configurationCount: 6,
      offlineHttp: { total: 2, matched: 1, unverified: 1, internal: 0 },
      coverage: { http: 2, nonHttp: 1, blocked: 1, untraced: 1, missingFromSnapshot: 1 },
      vendorTests: { passed: 1, incomplete: 1, unrecorded: 3 },
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(result).not.toHaveProperty('routes');
    expect(JSON.stringify(result)).not.toContain('vendor.example');
  });

  it('checks the template permission and separates offline matches from actual test outcomes', async () => {
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'example', entityType: 'groups' });
    const result = await endpointEvidence(client, 'example', 'groups');
    expect(get.mock.calls).toEqual([['/api/apps/example'], ['/api/apps/example/config-types/groups/canvas']]);
    expect(result).toMatchObject({
      coverage: 'http',
      provenance: { currentTenantVendorCheck: 'not_run' },
      routes: [
        { request: 'GET /groups', referenceTemplate: '/groups', state: 'matched', referenceUrl: 'https://vendor.example/spec' },
        { request: 'GET /shared', referenceTemplate: null, state: 'unverified', referenceUrl: null },
      ],
      vendorTest: {
        status: 'incomplete', blocked: 'ml-license', steps: ['Validate'],
        runners: { Main: [], Community: [] }, recorded: '2026-11-01T00:00:00Z',
      },
    });
  });

  it('returns each recorded runner separately from the configuration lifecycle', async () => {
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'example', entityType: 'backup' });
    const result = await endpointEvidence(client, 'example', 'backup');
    expect(result).toMatchObject({
      provenance: { currentTenantVendorCheck: 'not_run' },
      vendorTest: {
        status: 'passed', version: '1', recorded: '2026-11-01T00:00:00Z',
        steps: ['Validate', 'Deploy', 'Read back', 'Health', 'Roll back', 'Verify removal'],
        runners: { Main: ['validate', 'healthCheck'], Community: ['validate'] },
      },
    });
  });

  it.each([
    ['backup', 'nonHttp', 'passed'],
    ['blocked', 'blocked', 'unrecorded'],
    ['untraced', 'untraced', 'unrecorded'],
  ])('does not infer an HTTP match for %s', async (id, coverage, status) => {
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'example', entityType: id });
    expect(await endpointEvidence(client, 'example', id)).toMatchObject({
      coverage, vendorTest: { status }, routes: [], offlineHttp: { total: 0 },
      ...(id === 'backup' ? { nonHttp: { transport: 'grpc', operation: 'List' } } : {}),
    });
  });

  it.each(['hidden', 'new', 'missing', 'constructor'])('rejects unknown or inaccessible type %s', async (id) => {
    const { client, get } = setup();
    await expect(endpointEvidence(client, 'example', id)).rejects.toThrow();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('rejects disabled apps and mismatched template responses', async () => {
    await expect(endpointEvidence(setup({ ...example, enabled: false }).client, 'example')).rejects.toThrow(/disabled/);
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'example', entityType: 'roles' });
    await expect(endpointEvidence(client, 'example', 'groups')).rejects.toThrow(/does not match/);
  });

  it('propagates the tenant permission denial without falling back to local data', async () => {
    const { client, get } = setup();
    get.mockRejectedValueOnce(VeltrixApiError.from(403, { error: 'Denied' }));
    await expect(endpointEvidence(client, 'example', 'groups')).rejects.toMatchObject({ status: 403 });
  });
});

describe('Configuration evidence gaps', () => {
  const template = (path: string) => ({ toolType: 'example', entityType: path.split('/')[5] });
  const gaps = (client: VeltrixClient, options: Parameters<typeof endpointEvidence>[3]) =>
    endpointEvidence(client, 'example', undefined, options);

  it('checks only matching catalog entries and counts shared HTTP routes per owner', async () => {
    const { client, get } = setup();
    get.mockImplementation(async (path) => template(path));
    const result = await gaps(client, { gap: 'unmatched_routes' });
    expect(result).toMatchObject({
      gap: 'unmatched_routes',
      gaps: [
        { configTypeId: 'groups', unmatchedRoutes: 1, vendorTestStatus: 'incomplete' },
        { configTypeId: 'roles', unmatchedRoutes: 1, vendorTestStatus: 'unrecorded' },
      ],
      nextAfterConfigTypeId: null,
      provenance: { currentTenantVendorCheck: 'not_run' },
    });
    expect(get.mock.calls).toEqual([
      ['/api/apps/example'],
      ['/api/apps/example/config-types/groups/canvas'],
      ['/api/apps/example/config-types/roles/canvas'],
    ]);
    expect(JSON.stringify(result)).not.toMatch(/\/shared|vendor\.example|hidden|ml-license|referenceTemplate|steps/);
  });

  it('keeps absent tests separate from incomplete runs and missing snapshot entries', async () => {
    const { client, get } = setup();
    get.mockImplementation(async (path) => template(path));
    const result = await gaps(client, { gap: 'no_vendor_test' });
    expect(result).toMatchObject({
      gaps: [
        { configTypeId: 'blocked', unmatchedRoutes: 0, vendorTestStatus: 'unrecorded' },
        { configTypeId: 'roles', unmatchedRoutes: 1, vendorTestStatus: 'unrecorded' },
        { configTypeId: 'untraced', unmatchedRoutes: 0, vendorTestStatus: 'unrecorded' },
      ],
      nextAfterConfigTypeId: null,
    });
    expect(get).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(result)).not.toMatch(/groups|backup|new|hidden|Requires a tenant/);
  });

  it('paginates by permitted IDs, skips 403 and 404, and rechecks access on the next page', async () => {
    const { client, get } = setup();
    get.mockImplementation(async (path) => {
      if (path === '/api/apps/example') return example;
      const { entityType } = template(path);
      if (entityType === 'blocked') throw VeltrixApiError.from(403, { error: 'blocked forbidden' });
      if (entityType === 'untraced') throw VeltrixApiError.from(404, { error: 'untraced missing' });
      return template(path);
    });
    const first = await gaps(client, { gap: 'either', limit: 1 });
    expect(first).toMatchObject({ gaps: [{ configTypeId: 'groups' }], nextAfterConfigTypeId: 'groups' });
    expect(get).toHaveBeenCalledTimes(4);
    const second = await gaps(client, { gap: 'either', limit: 1, afterConfigTypeId: 'groups' });
    expect(second).toMatchObject({ gaps: [{ configTypeId: 'roles' }], nextAfterConfigTypeId: null });
    expect(get.mock.calls.filter(([path]) => path.endsWith('/roles/canvas'))).toHaveLength(2);
    expect(JSON.stringify([first, second])).not.toMatch(/blocked|untraced|hidden|configurationCount|vendorTests|coverage/);
  });

  it('can return an empty page with no hint about denied candidates', async () => {
    const { client, get } = setup();
    get.mockRejectedValue(VeltrixApiError.from(403, { error: 'private information' }));
    const result = await gaps(client, { gap: 'either', limit: 2 });
    expect(result).toMatchObject({ gaps: [], nextAfterConfigTypeId: null });
    expect(JSON.stringify(result)).not.toMatch(/private|groups|roles|blocked|untraced|hidden/);
  });

  it.each([0, 401, 429, 500])('fails a scan on status %i without leaking candidate names', async (status) => {
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'example', entityType: 'groups' })
      .mockRejectedValueOnce(VeltrixApiError.from(status, { error: 'roles private' }));
    const request = gaps(client, { gap: 'unmatched_routes' });
    await expect(request).rejects.toMatchObject({ status });
    await expect(request).rejects.not.toThrow(/roles private/);
  });

  it('rejects mismatched templates before a filtered result is returned', async () => {
    const { client, get } = setup();
    get.mockResolvedValue({ toolType: 'other', entityType: 'groups' });
    await expect(gaps(client, { gap: 'either' })).rejects.toThrow(/verify/);
  });

  it('requires a filter for pagination and forbids combining gaps with detail requests', async () => {
    const { client, get } = setup();
    await expect(gaps(client, { limit: 2 })).rejects.toThrow(/gap/);
    await expect(gaps(client, { afterConfigTypeId: 'groups' })).rejects.toThrow(/gap/);
    await expect(gaps(client, { limit: 0, gap: 'either' })).rejects.toThrow(/limit/);
    await expect(gaps(client, { limit: 21, gap: 'either' })).rejects.toThrow(/limit/);
    await expect(endpointEvidence(client, 'example', 'groups', { gap: 'either' })).rejects.toThrow(/separately/);
    expect(get).not.toHaveBeenCalled();
  });

  it('skips all permission lookups if the tenant catalog has no matching entries', async () => {
    const { client, get } = setup({ ...example, configurationTypes: [{ id: 'backup', name: 'Backup' }] });
    expect(await gaps(client, { gap: 'either' })).toMatchObject({ gaps: [], nextAfterConfigTypeId: null });
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe('Recorded vendor test review', () => {
  const template = (path: string) => ({ toolType: 'example', entityType: path.split('/')[5] });
  const review = (client: VeltrixClient, options: Parameters<typeof endpointEvidence>[3]) =>
    endpointEvidence(client, 'example', undefined, options);
  const fullCatalog = {
    ...example, configurationTypes: [...example.configurationTypes, { id: 'hidden', name: 'Hidden' }],
  };

  it('lists only recorded runs in the current catalog and excludes raw steps and route details', async () => {
    const { client, get } = setup();
    get.mockImplementation(async (path) => template(path));
    const result = await review(client, { vendorResult: 'recorded' });
    expect(result).toMatchObject({
      vendorResult: 'recorded',
      provenance: { currentTenantVendorCheck: 'not_run' },
      vendorRuns: [
        { configTypeId: 'backup', status: 'passed', recorded: '2026-11-01T00:00:00Z', version: '1' },
        { configTypeId: 'groups', status: 'incomplete', recorded: '2026-11-01T00:00:00Z', version: '1', blocked: 'ml-license' },
      ],
      nextAfterConfigTypeId: null,
    });
    expect(get).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(result)).not.toMatch(/hidden|private|routes|vendor\.example|runners|steps|unrecorded|vendorTests/);
  });

  it.each([
    ['passed', ['backup']],
    ['incomplete', ['groups', 'hidden']],
    ['blocked', ['groups']],
  ] as const)('checks only candidates for %s and distinguishes vendor blocks from offline blocks', async (vendorResult, ids) => {
    const { client, get } = setup(fullCatalog);
    get.mockImplementation(async (path) => template(path));
    const result = await review(client, { vendorResult });
    expect(result).toMatchObject({ vendorResult, vendorRuns: ids.map((configTypeId) => ({ configTypeId })) });
    expect(get.mock.calls.slice(1)).toEqual(ids.map((id) => ['/api/apps/example/config-types/' + id + '/canvas']));
  });

  it('uses an exclusive cutoff on the actual vendor timestamp before requesting templates', async () => {
    const { client, get } = setup(fullCatalog);
    get.mockImplementation(async (path) => template(path));
    const recordedBefore = '2026-11-01T00:00:00.000Z';
    const result = await review(client, { vendorResult: 'recorded', recordedBefore });
    expect(result).toMatchObject({
      recordedBefore,
      vendorRuns: [{ configTypeId: 'hidden', recorded: '2026-10-15T00:00:00Z' }],
    });
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('uses the last readable ID as the cursor and rechecks access after it changes', async () => {
    const { client, get } = setup(fullCatalog);
    let revoked = false;
    get.mockImplementation(async (path) => {
      if (path === '/api/apps/example') return fullCatalog;
      if (path.includes('/groups/')) throw VeltrixApiError.from(403, { error: 'groups denied' });
      if (revoked && path.includes('/hidden/')) throw VeltrixApiError.from(404, { error: 'hidden missing' });
      return template(path);
    });
    const first = await review(client, { vendorResult: 'recorded', limit: 1 });
    expect(first).toMatchObject({ vendorRuns: [{ configTypeId: 'backup' }], nextAfterConfigTypeId: 'backup' });
    revoked = true;
    const second = await review(client, { vendorResult: 'recorded', limit: 1, afterConfigTypeId: 'backup' });
    expect(second).toMatchObject({ vendorRuns: [], nextAfterConfigTypeId: null });
    expect(JSON.stringify([first, second])).not.toMatch(/ml-license|groups|hidden|private|configurationCount/);
  });

  it('rejects mismatched templates and fails closed on rate limits', async () => {
    const { client, get } = setup();
    get.mockResolvedValueOnce({ toolType: 'other', entityType: 'groups' });
    await expect(review(client, { vendorResult: 'blocked' })).rejects.toThrow(/verify/);
    get.mockResolvedValueOnce(example).mockRejectedValueOnce(VeltrixApiError.from(429, { error: 'groups private' }));
    const request = review(client, { vendorResult: 'blocked' });
    await expect(request).rejects.toMatchObject({ status: 429 });
    await expect(request).rejects.not.toThrow(/groups private/);
  });
});

describe('Recorded vendor checks', () => {
  const app = {
    appId: 'review', name: 'Review', enabled: true,
    configurationTypes: [
      'baseline', 'blocked', 'denied', 'empty', 'incomplete', 'missing', 'nochange',
      'partial', 'removal', 'restoration', 'reversed', 'unrecorded',
    ].map((id) => ({ id, name: id })),
  };
  const all = ['rollback_verified', 'drift_after_change', 'both_edition_runners'] as const;
  function fixture() {
    const { client, get } = setup(app);
    get.mockImplementation(async (path) => {
      if (path === '/api/apps/review') return app;
      const entityType = path.split('/')[5];
      if (entityType === 'denied') throw VeltrixApiError.from(403, { error: 'denied private' });
      return { toolType: 'review', entityType };
    });
    return { client, get };
  }

  it.each([
    ['baseline', ['rollback_verified', 'both_edition_runners']],
    ['blocked', []],
    ['empty', ['rollback_verified']],
    ['incomplete', []],
    ['missing', ['rollback_verified', 'both_edition_runners']],
    ['nochange', ['rollback_verified', 'both_edition_runners']],
    ['partial', ['rollback_verified', 'drift_after_change']],
    ['removal', all],
    ['restoration', all],
    ['reversed', []],
  ] as const)('requires direct evidence for each successful check on %s', async (id, checks) => {
    const result = await endpointEvidence(fixture().client, 'review', id);
    expect(result).toMatchObject({
      vendorTest: { passedChecks: checks },
      provenance: { currentTenantVendorCheck: 'not_run' },
    });
  });

  it('requires every requested check, omits restricted entries and rechecks the next page', async () => {
    const { client, get } = fixture();
    const query = { vendorResult: 'passed' as const, requiredChecks: [...all], limit: 1 };
    const first = await endpointEvidence(client, 'review', undefined, query);
    const second = await endpointEvidence(client, 'review', undefined, { ...query, afterConfigTypeId: 'removal' });
    expect(first).toMatchObject({
      requiredChecks: all,
      vendorRuns: [{ configTypeId: 'removal', passedChecks: all }],
      nextAfterConfigTypeId: 'removal',
    });
    expect(second).toMatchObject({
      vendorRuns: [{ configTypeId: 'restoration', passedChecks: all }],
      nextAfterConfigTypeId: null,
    });
    expect(JSON.stringify([first, second])).not.toMatch(/denied|private|missing|partial|baseline|unrecorded/);
    expect(get.mock.calls.map(([path]) => path.split('/')[5]).filter(Boolean)).toEqual([
      'denied', 'removal', 'restoration', 'restoration',
    ]);
  });

  it('can query drift independently of the full runner group', async () => {
    const { client } = fixture();
    const result = await endpointEvidence(client, 'review', undefined, {
      vendorResult: 'passed', requiredChecks: ['drift_after_change'],
    });
    expect(result).toMatchObject({ vendorRuns: [
      { configTypeId: 'partial' }, { configTypeId: 'removal' }, { configTypeId: 'restoration' },
    ] });
  });

  it('applies the run cutoff and required checks before permission lookups', async () => {
    const { client, get } = fixture();
    expect(await endpointEvidence(client, 'review', undefined, {
      vendorResult: 'passed', requiredChecks: [...all], recordedBefore: '2026-11-01T00:00:00Z',
    })).toMatchObject({ vendorRuns: [], nextAfterConfigTypeId: null });
    expect(get).toHaveBeenCalledTimes(1);
  });
});
