// Runs the built stdio server against a loopback API fixture. No tenant or
// vendor credentials are read. The Entra groups validator is the real handler.
const { strict: assert } = require('node:assert');
const { readFileSync, readdirSync } = require('node:fs');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { load } = require('js-yaml');
const { buildSync } = require('esbuild');

const root = resolve(__dirname, '../../apps');
const read = (...parts) => load(readFileSync(resolve(root, ...parts), 'utf8')) ?? {};
const apps = new Map();
const templates = new Map();
for (const folder of readdirSync(root, { withFileTypes: true })) {
  if (!folder.isDirectory()) continue;
  const { id: appId, name, pipeline } = read(folder.name, 'manifest.yaml');
  assert.equal(folder.name, appId);
  assert(!apps.has(appId));
  const configurationTypes = pipeline.configurationTypes.map(({ id, name }) => ({ id, name }));
  assert.equal(new Set(configurationTypes.map((type) => type.id)).size, configurationTypes.length);
  for (const ct of pipeline.configurationTypes) {
    const base = '/api/apps/' + appId + '/config-types/' + ct.id;
    templates.set(base + '/canvas', read(appId, ct.canvasTemplate));
    templates.set(base + '/defaults', ct.defaultConfig ? read(appId, ct.defaultConfig) : {});
  }
  apps.set(appId, { appId, name, id: randomUUID(), configurationTypes, enabled: true });
}
assert(apps.size);
const entra = 'microsoft-entra-id';
const edition = process.env.VELTRIX_EDITION ?? 'main';
const apiKey = edition === 'community' ? Buffer.alloc(32, 251).toString('base64url') : 'vltx_' + randomUUID();
const canvasId = randomUUID();
const draftTargets = new Set();

// Synthetic saved canvases exercise relationship direction and paging for
// every manifest type without reading any real configuration or environment.
const environmentId = randomUUID();
const graphs = new Map();
for (const { appId, configurationTypes } of apps.values()) {
  const nodes = configurationTypes.map(({ id, name }) => ({ id: randomUUID(), name, type: id, status: 'DRAFT' }));
  const edges = nodes.slice(1).map(({ id }, index) => ({ from: id, to: nodes[index].id, field: 'fixtureReference' }));
  graphs.set(appId, { nodes, edges, order: nodes.map(({ id }) => id), blocked: [] });
}

async function main() {
  const { outputFiles } = buildSync({
    entryPoints: [resolve(root, entra, 'config-types/groups/validate.ts')],
    platform: 'node',
    bundle: true,
    format: 'esm',
    write: false,
  });
  const { default: validate } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  let groupDraft;
  const api = createServer(async (req, res) => {
    const json = (value, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    try {
      assert.equal(req.headers['x-api-key'], apiKey);
      if (req.method === 'GET') {
        if (req.url === '/api/subscription/mcp-access') return json({ enabled: true });
        if (edition === 'community') {
          if (req.url === '/api/configuration-canvas/' + canvasId) {
            return json({ id: canvasId, appId: entra, configTypeId: 'groups', status: 'DRAFT' });
          }
          if (req.url === '/api/pipeline/canvas/' + canvasId + '/deployments?limit=6') return json([]);
        } else if (req.url === '/api/pipeline/canvas/' + canvasId + '/pipeline-status') {
          return json({ appId: entra, configured: true, canvasStatus: 'DRAFT', stages: [] });
        }
        if (req.url === '/api/apps') return json(Array.from(apps.values(), ({ configurationTypes, ...item }) => item));
        const slug = req.url.split('/')[3];
        if (req.url === '/api/apps/' + slug + '/relationships?environmentId=' + environmentId && graphs.has(slug)) {
          return json(graphs.get(slug));
        }
        if (req.url === '/api/apps/' + slug && apps.has(slug)) return json(apps.get(slug));
        if (templates.has(req.url)) return json(templates.get(req.url));
      }
      if (req.method === 'POST' && req.url === '/api/configuration-canvas') {
        let body = '';
        for await (const chunk of req) body += chunk;
        const draft = JSON.parse(body);
        assert.equal(draft.appId, draft.toolType);
        assert.equal(draft.configTypeId, draft.entityType);
        assert(apps.get(draft.appId)?.configurationTypes.some(({ id }) => id === draft.configTypeId));
        const key = draft.appId + '/' + draft.configTypeId;
        assert(!draftTargets.has(key));
        draftTargets.add(key);
        if (key === entra + '/groups') groupDraft = draft;
        return json({ id: canvasId, status: 'DRAFT' }, 201);
      }
      if (req.method === 'POST' && req.url === '/api/pipeline/canvas/' + canvasId + '/validate') {
        const items = groupDraft.sections.map(({ name, fields }) => ({
          name, fields: Object.fromEntries(fields.map(({ key, value }) => [key, value])),
        }));
        return json(validate({ canvas: { ...groupDraft, items } }));
      }
      json({ error: 'Unexpected request' }, 400);
    } catch {
      json({ error: 'Request violated fixture contract' }, 400);
    }
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  const client = new Client({ name: 'catalog-contract', version: '1.0.0' });
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert(!result.isError, name + ' failed for ' + JSON.stringify(args));
    return JSON.parse(result.content[0].text);
  };
  const checkPages = async (appId, summary, query, key, expected, limit) => {
    const listed = [];
    let afterConfigTypeId;
    do {
      const page = await call('veltrix_get_endpoint_evidence', { appId, ...query, limit, afterConfigTypeId });
      const rows = page[key];
      assert(rows.length <= limit && JSON.stringify(page, null, 2).length < 6000);
      assert.deepEqual(page.provenance, summary.provenance);
      for (const [field, value] of Object.entries(query)) assert.deepEqual(page[field], value);
      listed.push(...rows);
      assert(listed.length <= expected.length);
      afterConfigTypeId = page.nextAfterConfigTypeId;
      if (afterConfigTypeId !== null) {
        assert.equal(rows.length, limit);
        assert.equal(afterConfigTypeId, listed.at(-1).configTypeId);
      }
    } while (afterConfigTypeId !== null);
    assert.deepEqual(listed, expected);
    return listed.length;
  };
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [resolve(__dirname, '../dist/index.js')],
      env: { VELTRIX_EDITION: edition, VELTRIX_API_URL: 'http://127.0.0.1:' + api.address().port, VELTRIX_API_KEY: apiKey },
    }));
    const match = await call('veltrix_resolve_app', { query: 'Entra', configTypeQuery: 'Security Groups' });
    assert.equal(match.configTypeId, 'groups');
    assert.equal(match.appId, entra);
    assert.equal((await call('veltrix_resolve_app', { query: 'Microsoft' })).status, 'ambiguous');
    const { canvas } = await call('veltrix_get_config_type_schema', { appId: entra, configTypeId: 'groups' });
    const field = canvas.item.groups.flatMap(({ fields }) => fields).find(({ key }) => key === 'name');
    assert(field?.required);
    const example = await call('veltrix_preview_canvas', {
      appId: entra, configTypeId: 'groups', name: 'Entra security groups', items: [{ name: 'Reviewers' }],
    });
    assert.equal(example.status, 'ready_for_draft');
    assert.equal(example.draft.sections[0].name, 'Reviewers');
    assert.equal(draftTargets.size, 0);
    let tested = 0;
    let observed = 0;
    let planned = 0;
    let recordedTests = 0;
    let checkedGaps = 0;
    const checkedRuns = { recorded: 0, passed: 0, incomplete: 0, blocked: 0 };
    const checkTotals = { rollback_verified: 0, drift_after_change: 0, both_edition_runners: 0 };
    let allPassed = 0;
    for (const { appId, configurationTypes } of apps.values()) {
      const graph = graphs.get(appId);
      const request = { appId, environmentId };
      const planIds = [];
      let page = 1;
      do {
        const result = await call('veltrix_analyze_relationships', { ...request, canvasId: graph.order.at(-1), page });
        assert(result.reviewOnly && result.held === 0 && result.ordered === graph.nodes.length);
        for (const row of result.items) {
          assert.equal(row.position, planIds.length + 1);
          assert.equal(row.configTypeId, configurationTypes[planIds.length].id);
          planIds.push(row.canvasId);
        }
        assert(!result.nextPage || result.nextPage === page + 1);
        page = result.nextPage;
      } while (page);
      assert.deepEqual(planIds, graph.order);
      planned += planIds.length;
      for (const view of ['impact', 'dependencies']) {
        const canvasId = view === 'impact' ? graph.order[0] : graph.order.at(-1);
        const result = await call('veltrix_analyze_relationships', { ...request, canvasId, view });
        assert.equal(result.total, graph.nodes.length - 1);
        assert.equal(result.direct, graph.nodes.length > 1 ? 1 : 0);
        if (result.total) assert.equal(result.items[0].canvasId, view === 'impact' ? graph.order[1] : graph.order.at(-2));
      }
      const summary = await call('veltrix_get_endpoint_evidence', { appId });
      assert.equal(summary.configurationCount, configurationTypes.length);
      assert.equal(summary.coverage.missingFromSnapshot, 0);
      assert.equal(summary.routes, undefined);
      assert.equal(summary.provenance.source, 'packaged_snapshot');
      assert.equal(summary.provenance.currentTenantVendorCheck, 'not_run');
      assert.equal(summary.provenance.apiReviewRecorded, summary.recorded);
      assert(Number.isFinite(Date.parse(summary.provenance.offlineLifecycleRecorded)));
      const counts = { passed: 0, incomplete: 0, unrecorded: 0 };
      const expectedGaps = new Map();
      const expectedRuns = new Map();
      observed += summary.offlineHttp.total;
      const resolved = await call('veltrix_resolve_app', { query: appId });
      assert.equal(resolved.appId, appId);
      assert.deepEqual(resolved.configurationTypes.map((type) => type.configTypeId), configurationTypes.map((type) => type.id));
      for (const { configTypeId } of resolved.configurationTypes) {
        const evidence = await call('veltrix_get_endpoint_evidence', { appId, configTypeId });
        assert.equal(evidence.appId, appId);
        assert.equal(evidence.configTypeId, configTypeId);
        assert.equal(evidence.routes.length, evidence.offlineHttp.total);
        assert.equal(evidence.coverage === 'http', evidence.routes.length > 0);
        assert.notEqual(evidence.coverage, 'untraced', appId + '/' + configTypeId);
        if (evidence.routes.length === 0) {
          assert(evidence.nonHttp.operation.length);
          assert(evidence.nonHttp.detail.length);
          assert.equal(evidence.coverage, evidence.nonHttp.transport === 'blocked' ? 'blocked' : 'nonHttp');
        }
        for (const route of evidence.routes) {
          if (route.state === 'matched') {
            assert(route.referenceUrl.startsWith('https://'));
            assert(route.referenceTemplate.startsWith('/'));
          }
        }
        assert(['passed', 'incomplete', 'unrecorded'].includes(evidence.vendorTest.status));
        assert.deepEqual(evidence.provenance, summary.provenance);
        const run = evidence.vendorTest;
        counts[run.status]++;
        const unmatchedRoutes = evidence.routes.filter((route) => route.state !== 'matched').length;
        if (unmatchedRoutes || run.status === 'unrecorded') {
          expectedGaps.set(configTypeId, { configTypeId, unmatchedRoutes, vendorTestStatus: run.status });
        }
        if (run.status === 'unrecorded') {
          assert.deepEqual(run, { status: 'unrecorded' });
        } else {
          recordedTests++;
          const passedChecks = [];
          if (run.status === 'passed') {
            const rollback = run.steps.indexOf('Roll back');
            const verified = run.steps.slice(rollback + 1).some((step) => /^Verify (removal|restoration)$/.test(step));
            if (verified && rollback > run.steps.indexOf('Deploy')) passedChecks.push('rollback_verified');
            const editions = [run.runners.Main, run.runners.Community];
            const detected = run.steps.slice(run.steps.indexOf('Deploy') + 1)
              .some((step) => /^(Drift detected|Detect (change|removal|restored value))$/.test(step));
            if (detected && editions.every((checks) => checks.includes('driftAfterChange') && checks.includes('driftDetect'))) {
              passedChecks.push('drift_after_change');
            }
            if (editions.every((checks) => ['validate', 'getStatus', 'healthCheck', 'driftDetect'].every((name) => checks.includes(name)))) {
              passedChecks.push('both_edition_runners');
            }
          }
          assert.deepEqual(run.passedChecks, passedChecks);
          expectedRuns.set(configTypeId, {
            passedChecks,
            configTypeId, status: run.status, recorded: run.recorded, version: run.version,
            ...(run.blocked ? { blocked: run.blocked } : {}),
          });
          assert(run.version && Number.isFinite(Date.parse(run.recorded)));
          assert(Array.isArray(run.steps) && Array.isArray(run.runners.Main) && Array.isArray(run.runners.Community));
          if (run.status === 'passed') {
            assert(!run.blocked);
            assert(run.steps.includes('Roll back'));
            assert(run.steps.includes('Verify removal') || run.steps.includes('Verify restoration'));
          }
        }
        const args = { appId, configTypeId, name: 'Routing test' };
        const preview = await call('veltrix_preview_canvas', { ...args, items: [{ __undeclared_mcp_test: true }] });
        assert.equal(preview.status, 'needs_input');
        assert.equal(preview.saved, false);
        assert(!preview.draft);
        assert(preview.errors.some(({ message }) => message === 'Unknown field'), appId + '/' + configTypeId);
        tested++;
        if (appId === entra && configTypeId === 'groups') args.sections = example.draft.sections;
        const draft = await call('veltrix_create_canvas', args);
        assert.equal(draft.status, 'DRAFT');
      }
      assert.deepEqual(summary.vendorTests, counts);
      const expected = [...expectedGaps.keys()].sort().map((id) => expectedGaps.get(id));
      checkedGaps += await checkPages(appId, summary, { gap: 'either' }, 'gaps', expected, 20);
      const runs = [...expectedRuns.keys()].sort().map((id) => expectedRuns.get(id));
      for (const vendorResult of Object.keys(checkedRuns)) {
        const results = runs.filter((run) => vendorResult === 'recorded' ||
          run.status === vendorResult || (vendorResult === 'blocked' && run.blocked));
        checkedRuns[vendorResult] += await checkPages(appId, summary, { vendorResult }, 'vendorRuns', results, 5);
      }
      const checks = Object.keys(checkTotals);
      for (const requiredChecks of [...checks.map((check) => [check]), checks]) {
        const expected = runs.filter((run) => requiredChecks.every((check) => run.passedChecks.includes(check)));
        const count = await checkPages(appId, summary, { vendorResult: 'passed', requiredChecks }, 'vendorRuns', expected, 5);
        if (requiredChecks.length === 1) checkTotals[requiredChecks[0]] += count;
        else allPassed += count;
      }
      if (runs.length) {
        const recordedBefore = runs.map(({ recorded }) => recorded).sort().at(-1);
        const older = runs.filter((run) => run.recorded < recordedBefore);
        await checkPages(appId, summary, { vendorResult: 'recorded', recordedBefore }, 'vendorRuns', older, 5);
      }
    }
    const pipeline = await call('veltrix_get_pipeline_status', { canvasId });
    assert.equal(pipeline.canvasStatus, 'DRAFT');
    assert.equal(pipeline.configured, edition === 'main');
    if (edition === 'community') {
      assert.equal(pipeline.promotionFlowAvailable, false);
      assert.deepEqual(pipeline.recentDeployments, []);
    }
    console.log('Passed', edition, 'pipeline status routing.');
    const validation = await call('veltrix_validate_canvas', { canvasId });
    assert.equal(validation.valid, true);
    assert.equal(planned, tested);
    console.log('Verified synthetic relationship analysis for', planned, 'saved canvases across', graphs.size, 'apps.');
    console.log('Inspected', observed, 'offline HTTP routes and', recordedTests, 'recorded vendor tests across', tested, 'configuration types.');
    assert.equal(checkedRuns.recorded, recordedTests);
    assert.equal(checkedRuns.passed + checkedRuns.incomplete, recordedTests);
    assert(checkedRuns.blocked <= checkedRuns.incomplete);
    console.log('Verified filtered vendor tests', checkedRuns);
    console.log('Verified recorded checks', { ...checkTotals, allPassed });
    console.log('Verified', checkedGaps, 'paginated configuration gaps against the individual evidence results.');
    console.log('Rejected unknown fields before saving for', tested, 'templates.');
    console.log('Passed', edition, 'stdio routing for', apps.size, 'apps and', draftTargets.size, 'app/type pairs against a loopback fixture.');
    console.log('Passed Entra groups validation with the repository handler.');
  } finally {
    await client.close();
    api.close();
    api.closeAllConnections();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
