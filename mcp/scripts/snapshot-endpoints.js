// Build a package-local reference from explicitly selected platform reports.
// Only approved fields are included. This command makes no network requests.
const assert = require('node:assert/strict');
const { mkdirSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');

const editions = ['Main', 'Community'];
const runnerChecks = ['validate', 'getStatus', 'healthCheck', 'driftDetect', 'driftAfterChange'];
const lifecycle = ['Validate', 'Deploy', 'Read back', 'Health', 'Roll back'];
const steps = new Set([
  ...lifecycle, 'Verify removal', 'Verify restoration', 'Verify clean', 'Compare deployed fields',
  'Manual change', 'Drift detected', 'Recover', 'Restore prior value', 'Refuse invalid connection',
  'Reapply baseline', 'Partial failure detected', 'Restore group attributes', 'Verify restored roles',
  'Detect removal', 'Detect restored value', 'Detect change', 'Verify grants only', 'Replace', 'Restore existing',
]);

function timestamp(value, context) {
  assert(typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value, 'Expected a UTC timestamp for ' + context);
  return value;
}

// Mirror build-assurance.mjs. A configuration lifecycle and its per-edition
// runner checks are separate observations. Never infer a drift check from a pass.
function vendorTest(live, context) {
  assert(typeof live?.passed === 'boolean', 'Missing vendor test status for ' + context);
  assert(typeof live.version === 'string' && /^[\w][\w .+()-]{0,95}$/.test(live.version),
    'Invalid vendor version for ' + context);
  assert(Array.isArray(live.steps) && live.steps.every((step) => steps.has(step)), 'Invalid vendor steps for ' + context);
  if (live.blocked !== undefined) {
    assert(!live.passed && ['ml-license', 'vault-enterprise', 'cribl-license'].includes(live.blocked),
      'Invalid vendor block for ' + context);
  }
  if (live.passed) {
    const at = (step) => live.steps.indexOf(step);
    assert(lifecycle.every((step) => at(step) >= 0) &&
      at('Validate') < at('Deploy') &&
      ['Read back', 'Health'].every((step) => at('Deploy') < at(step) && at(step) < at('Roll back')) &&
      ['Verify restoration', 'Verify removal'].some((step) => at(step) > at('Roll back')),
    'Incomplete passing vendor test for ' + context);
  }
  const runners = {};
  for (const edition of editions) {
    const checks = live.runners?.[edition];
    assert(Array.isArray(checks) && checks.length === new Set(checks).size &&
      checks.every((check) => runnerChecks.includes(check)), 'Invalid ' + edition + ' runner checks for ' + context);
    runners[edition] = checks;
  }
  return {
    status: live.passed ? 'passed' : 'incomplete',
    version: live.version,
    recorded: timestamp(live.recorded, context),
    steps: live.steps,
    runners,
    ...(live.blocked ? { blocked: live.blocked } : {}),
  };
}

function buildSnapshot({ review, assurance }, manifests, companion) {
  if (companion) {
    assert.deepEqual(companion.review, review, 'Main and Community endpoint reports differ');
    assert.deepEqual(companion.assurance, assurance, 'Main and Community assurance reports differ');
  }
  const recorded = timestamp(review.recorded, 'API review');
  const offlineLifecycleRecorded = timestamp(assurance?.recorded, 'offline lifecycle report');
  const catalog = new Map(review.apps.map((app) => [app.id, app]));
  const tests = new Map(assurance.apps.map((app) => [app.id, app]));
  assert.equal(catalog.size, review.apps.length, 'Duplicate appId in review');
  assert.equal(tests.size, assurance.apps.length, 'Duplicate appId in assurance');
  assert.equal(catalog.size, manifests.size, 'Review coverage differs from manifest catalog');
  assert.equal(tests.size, manifests.size, 'Assurance coverage differs from manifest catalog');
  const sources = Object.create(null);
  const apps = Object.create(null);
  for (const [appId, manifest] of manifests) {
    const app = catalog.get(appId);
    const testApp = tests.get(appId);
    assert(app && testApp, 'Missing report for ' + appId);
    assert.equal(manifest.id, appId, 'App manifest and folder differ');
    assert(app.name === manifest.name && testApp.name === manifest.name, 'App name mismatch for ' + appId);
    const configurations = manifest.pipeline.configurationTypes;
    const types = configurations.map(({ id }) => id);
    const ids = new Set(types);
    assert.equal(ids.size, types.length, 'Duplicate configuration ID in ' + appId);
    assert.equal(ids.size, app.configs, 'Review configuration count differs for ' + appId);
    const live = Object.create(null);
    const results = new Map(testApp.configs.map((config) => [config.id, config]));
    assert.equal(results.size, testApp.configs.length, 'Duplicate assurance configuration in ' + appId);
    assert.equal(results.size, ids.size, 'Assurance configuration count differs for ' + appId);
    for (const { id, name } of configurations) {
      const result = results.get(id);
      const context = appId + '/' + id;
      assert(result && result.name === name, 'Assurance configuration mismatch for ' + context);
      if (result.live !== null) live[id] = vendorTest(result.live, context);
    }
    const traced = new Set();
    const seen = new Set();
    const routes = app.routes.map(({ route, state, source, template, configs }) => {
      assert(/^(GET|HEAD|POST|PUT|PATCH|DELETE) \/(?!\/)[^\s?#]*(?:\?api-version=[\d.-]+(?:-preview)?)?$/.test(route),
        'Unexpected method, path or query in ' + appId);
      assert(!seen.has(route), 'Duplicate route in ' + appId);
      seen.add(route);
      assert(['matched', 'unverified', 'internal', 'review', 'deprecated'].includes(state), 'Unknown route state');
      assert(Array.isArray(configs) && configs.length > 0 && configs.length === new Set(configs).size,
        'Invalid route owners in ' + appId);
      if (state === 'matched' || template !== undefined) {
        assert(typeof template === 'string' && /^\/(?!\/)[^\s?#]*(?:\?api-version=[\d.-]+(?:-preview)?)?$/.test(template),
          'Missing or invalid reference template in ' + appId);
      }
      for (const id of configs) {
        assert(ids.has(id), 'Unknown route owner in ' + appId);
        traced.add(id);
      }
      if (source) {
        const url = new URL(review.sources[source]);
        assert(url.protocol === 'https:' && !url.username && !url.password, 'Expected a public HTTPS source');
        for (const key of url.searchParams.keys()) {
          assert(!/token|key|password|secret|signature|credential/i.test(key), 'Unexpected credential parameter');
        }
        sources[source] = url.href;
      } else assert.equal(state, 'unverified', 'Missing reference for ' + appId);
      return { route, state, source, template, configs };
    });
    assert.equal(traced.size, app.traced, 'Trace count mismatch for ' + appId);
    const nonHttp = Object.create(null);
    for (const { configTypeId, transport, operation, detail } of app.nonHttp ?? []) {
      assert(ids.has(configTypeId) && !traced.has(configTypeId) && !nonHttp[configTypeId], 'Invalid non-HTTP record in ' + appId);
      assert(['grpc', 'gmp', 'database', 'blocked'].includes(transport), 'Unknown non-HTTP transport');
      assert(typeof operation === 'string' && operation.trim() && typeof detail === 'string' && detail.trim());
      nonHttp[configTypeId] = { transport, operation, detail };
    }
    apps[appId] = { types, routes, nonHttp, live };
  }
  return { recorded, offlineLifecycleRecorded, editionsCompared: Boolean(companion), sources, apps };
}

function readReports(file) {
  const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
  return { review: json(file), assurance: json(resolve(dirname(file), 'assurance.json')) };
}

if (require.main === module) {
  const [input, companion] = process.argv.slice(2);
  assert(input, 'Use npm run snapshot:endpoints -- <api-review.json> [other-edition-api-review.json]');
  if (companion) assert.notEqual(resolve(dirname(companion)), resolve(dirname(input)), 'Supply distinct edition directories');
  const root = resolve(__dirname, '../../apps');
  const { load } = require('js-yaml');
  const manifests = new Map();
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      manifests.set(entry.name, load(readFileSync(resolve(root, entry.name, 'manifest.yaml'), 'utf8')));
    }
  }
  const snapshot = buildSnapshot(readReports(input), manifests, companion && readReports(companion));
  const directory = resolve(__dirname, '../data');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'endpoint-evidence.json'), JSON.stringify(snapshot) + '\n');
  const apps = Object.values(snapshot.apps);
  console.log('Saved evidence for', apps.length, 'apps,', apps.flatMap((a) => a.types).length, 'types,',
    apps.flatMap((a) => a.routes).length, 'HTTP routes and', apps.flatMap((a) => Object.keys(a.live)).length, 'vendor tests.');
}

module.exports = { buildSnapshot };
