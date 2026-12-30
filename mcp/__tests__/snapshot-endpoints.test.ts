const { buildSnapshot } = require('../scripts/snapshot-endpoints.js');

const config = { id: 'groups', name: 'Groups' };
const app = { id: 'example', name: 'Example' };
const manifests = new Map([[app.id, { ...app, pipeline: { configurationTypes: [config] } }]]);

function reports() {
  const live = {
    version: 'Example 1.2',
    recorded: '2026-11-02T00:00:00.000Z',
    passed: true,
    steps: ['Validate', 'Deploy', 'Health', 'Read back', 'Roll back', 'Verify restoration'],
    runners: { Main: ['validate', 'healthCheck'], Community: ['validate'] },
    logs: 'private data',
  };
  return {
    review: {
      recorded: '2026-11-03T00:00:00.000Z',
      sources: { docs: 'https://vendor.example/reference' },
      apps: [{
        ...app, configs: 1, traced: 1,
        routes: [{ route: 'GET /groups', state: 'matched', template: '/groups', source: 'docs', configs: ['groups'] }],
      }],
    },
    assurance: {
      recorded: '2026-11-01T00:00:00.000Z',
      apps: [{ ...app, configs: [{ ...config, live }] }],
    },
  };
}

describe('Package endpoint evidence', () => {
  it('preserves distinct times and per-edition checks and excludes unrelated fields', () => {
    const input = reports();
    const snapshot = buildSnapshot(input, manifests, reports());
    const { logs, passed, ...live } = input.assurance.apps[0].configs[0].live;
    expect(snapshot.editionsCompared).toBe(true);
    expect(snapshot.recorded).toBe(input.review.recorded);
    expect(snapshot.offlineLifecycleRecorded).toBe(input.assurance.recorded);
    expect(snapshot.apps.example.live.groups).toEqual({ ...live, status: passed ? 'passed' : 'incomplete' });
    expect(JSON.stringify(snapshot)).not.toContain(logs);
    expect(buildSnapshot(input, manifests).editionsCompared).toBe(false);
  });

  it('keeps partial license-blocked runs and distinguishes explicit absence of a test', () => {
    const input = reports();
    const row = input.assurance.apps[0].configs[0];
    Object.assign(row.live, {
      passed: false, steps: ['Validate'], blocked: 'vault-enterprise', runners: { Main: [], Community: [] },
    });
    expect(buildSnapshot(input, manifests).apps.example.live.groups).toMatchObject({
      status: 'incomplete', blocked: 'vault-enterprise', steps: ['Validate'],
    });
    Object.assign(row, { live: null });
    expect(buildSnapshot(input, manifests).apps.example.live).toEqual({});
  });

  it('rejects different endpoint or assurance reports between editions', () => {
    const companion = reports();
    companion.assurance.apps[0].configs[0].live.steps.pop();
    expect(() => buildSnapshot(reports(), manifests, companion)).toThrow(/assurance reports differ/);
    companion.review.apps[0].routes[0].route = 'GET /other';
    expect(() => buildSnapshot(reports(), manifests, companion)).toThrow(/endpoint reports differ/);
  });

  it('rejects missing, duplicate and swapped assurance records', () => {
    const input = reports();
    expect(() => buildSnapshot({ review: input.review }, manifests)).toThrow(/offline lifecycle/);
    const apps = input.assurance.apps;
    apps.push(apps[0]);
    expect(() => buildSnapshot(input, manifests)).toThrow(/Duplicate appId/);
    apps.pop();
    const records = apps[0].configs;
    records.push(records[0]);
    expect(() => buildSnapshot(input, manifests)).toThrow(/Duplicate assurance/);
    records.pop();
    records[0].id = 'roles';
    expect(() => buildSnapshot(input, manifests)).toThrow(/configuration mismatch/);
    records.pop();
    expect(() => buildSnapshot(input, manifests)).toThrow(/configuration count/);
  });

  it.each([
    { passed: undefined },
    { version: '' },
    { recorded: '2026-02-30T10:00:00.000Z' },
    { steps: ['Validate', 'Deploy', 'Health', 'Read back', 'Roll back'] },
    { steps: ['Validate', 'Deploy', 'Health', 'Read back', 'Verify removal', 'Roll back'] },
    { steps: ['Validate', 'unexpected vendor output'], passed: false },
    { blocked: 'ml-license' },
    { passed: false, blocked: 'unexpected vendor output' },
    { runners: { Main: ['validate'] } },
    { runners: { Main: ['validate', 'validate'], Community: [] } },
    { runners: { Main: ['unknown'], Community: [] } },
  ])('rejects inconsistent or incomplete live evidence %#', (changes) => {
    const input = reports();
    Object.assign(input.assurance.apps[0].configs[0].live, changes);
    expect(() => buildSnapshot(input, manifests)).toThrow();
  });

  it('rejects absent vendor status, duplicate HTTP owners and conflicting non-HTTP evidence', () => {
    const input = reports();
    const row = input.assurance.apps[0].configs[0];
    const { live } = row;
    Object.assign(row, { live: undefined });
    expect(() => buildSnapshot(input, manifests)).toThrow(/vendor test status/);
    row.live = live;
    const appReport = input.review.apps[0];
    const route = appReport.routes[0];
    route.configs.push('groups');
    expect(() => buildSnapshot(input, manifests)).toThrow(/route owners/);
    route.configs.pop();
    Object.assign(appReport, {
      nonHttp: [{ configTypeId: 'groups', transport: 'grpc', operation: 'List', detail: 'Group lookup' }],
    });
    expect(() => buildSnapshot(input, manifests)).toThrow(/non-HTTP record/);
  });

  it('requires a vendor path template and safe source for a match', () => {
    const input = reports();
    input.review.apps[0].routes[0].template = '';
    expect(() => buildSnapshot(input, manifests)).toThrow(/reference template/);
    input.review.apps[0].routes[0].template = '/groups';
    input.review.sources.docs += '?token=unexpected';
    expect(() => buildSnapshot(input, manifests)).toThrow(/credential/);
  });
});
