// Compile reviewed lifecycle reports into a portable, read-only catalog.
// Usage: node scripts/build-assurance.mjs output.json lifecycle.json [vendor.json ...]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const [out, offline, ...vendors] = process.argv.slice(2)
assert.ok(out && offline, 'Provide output path, lifecycle report and optional vendor reports')
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const recorded = (file, stamp) =>
  stamp ? new Date(stamp).toISOString() : fs.statSync(file).mtime.toISOString()
const root = fileURLToPath(new URL('../apps/', import.meta.url))
const { records, failures, recorded: offlineTime } = read(offline)
assert.deepEqual(failures, [], 'Resolve lifecycle failures before publishing coverage')
const index = new Map(records.map((r) => [r.id, r]))
assert.equal(index.size, records.length, 'Duplicate lifecycle record')
// Keep the initial worklist stable even when improved handlers no longer need an expanded fixture.
const followUp = new Set(read(new URL('./assurance-follow-up.json', import.meta.url)))
for (const key of followUp) assert.ok(index.has(key), 'Review removed follow-up configuration ' + key)
const denied = new Set()
const throttled = new Set()
function loadProbe(file, status, set) {
  if (!file) return
  const probe = read(file)
  assert.equal(probe.httpStatus, status)
  assert.deepEqual(probe.failures, [])
  assert.deepEqual(probe.records.map((r) => r.id).sort(), [...index.keys()].sort())
  for (const r of probe.records) {
    if (r.driftHttpRequests > 0) {
      assert.ok(['unverified', 'read failed'].includes(r.outage))
      set.add(r.id)
    }
  }
}
loadProbe(process.env.PERMISSION_RESULTS, 403, denied)
loadProbe(process.env.RATE_LIMIT_RESULTS, 429, throttled)
const live = new Map()
for (const file of vendors) {
  const { results, version, recorded: vendorTime } = read(file)
  assert.ok(typeof version === 'string' && version)
  for (const r of results) {
    assert.ok(index.has(r.id) && !live.has(r.id), 'Unknown or duplicate vendor result ' + r.id)
    const phases = ['Validate', 'Deploy', 'Read back', 'Health', 'Roll back']
    const restored = r.steps.some((x) => x === 'Verify removal' || x === 'Verify restoration')
    const passed = r.ok === true && restored && phases.every((x) => r.steps.includes(x))
    const runners = {}
    for (const edition of ['Main', 'Community']) {
      const run = r.runners?.[edition]
      runners[edition] = ['validate', 'getStatus', 'healthCheck', 'driftDetect'].filter(
        (h) => run?.[h]?.ok === true,
      )
      if (r.driftRunners?.[edition]?.driftDetect?.ok === true) runners[edition].push('driftAfterChange')
    }
    // Omit raw logs, vendor error messages, sample fields and connection details.
    const blocked = ['ml-license', 'vault-enterprise', 'cribl-license'].includes(r.blocked)
      ? r.blocked
      : undefined
    live.set(r.id, {
      version,
      recorded: recorded(file, vendorTime),
      passed: passed && !blocked,
      blocked,
      steps: r.steps,
      runners,
    })
  }
}
const apps = []
for (const folder of fs.readdirSync(root).sort()) {
  const file = path.join(root, folder, 'manifest.yaml')
  if (!fs.existsSync(file)) continue
  const manifest = yaml.load(fs.readFileSync(file, 'utf8'))
  const types = manifest.pipeline?.configurationTypes ?? []
  if (!types.length) continue
  const configs = types.map(({ id, name }) => {
    const key = manifest.id + '/' + id,
      row = index.get(key)
    assert.ok(row, 'Missing lifecycle record ' + key)
    assert.ok(
      row.deploy === 'refused' &&
        row.healthCheck === 'unhealthy' &&
        row.driftDetect === 'unverified' &&
        row.getStatus === 'absent' &&
        row.recovery === 'deployed' &&
        ['success', 'refused'].includes(row.rollback) &&
        ['unverified', 'read failed', 'unsupported'].includes(row.outage),
      'Unexpected offline result ' + key,
    )
    index.delete(key)
    return {
      id,
      name,
      outage: row.outage,
      rollback: row.rollback,
      followUp: followUp.has(key) || !!row.expandedFixture,
      healthOnly: !!row.healthOutageRequests,
      permissionDenied: denied.has(key),
      rateLimited: throttled.has(key),
      live: live.get(key) ?? null,
    }
  })
  apps.push({ id: manifest.id, name: manifest.name, configs })
}
assert.equal(index.size, 0, 'Lifecycle report contains configurations missing from the current catalog')
const report = { recorded: recorded(offline, offlineTime), apps, queues: [] }
// Queue evidence is kept separate from vendor lifecycle checks. A simulation
// can never promote a configuration to "vendor tested".
if (process.env.QUEUE_RESULTS) {
  const queue = read(process.env.QUEUE_RESULTS)
  const ids = records.map((r) => r.id).sort()
  report.queues = ['Main', 'Community'].map((edition) => {
    const run = queue.reports.find((row) => row.edition === edition)
    assert.ok(run && run.steps.length === 6 && live.get(run.appId + '/' + run.configTypeId)?.passed)
    assert.deepEqual(run.simulatedRecovery, ids, 'Missing or duplicate recovery scenarios for ' + edition)
    if (run.simulatedCollectors)
      assert.deepEqual(run.simulatedCollectors, run.simulatedExports, 'Incomplete collector test')
    if (run.simulatedExports) {
      assert.deepEqual(
        run.simulatedExports,
        records
          .filter((r) => r.outage === 'unsupported')
          .map((r) => r.id)
          .sort(),
        'Missing or duplicate export scenarios for ' + edition,
      )
    }
    return {
      edition,
      recorded: recorded(process.env.QUEUE_RESULTS, queue.recorded),
      count: ids.length,
      exportChecks: run.simulatedExports ?? [],
      collectorChecks: run.simulatedCollectors ?? [],
      driftCount: run.simulatedDriftCount === ids.length ? ids.length : 0,
      appId: run.appId,
      configTypeId: run.configTypeId,
      steps: run.steps,
    }
  })
}
fs.writeFileSync(out, JSON.stringify(report) + '\n')
console.log(apps.length, 'apps,', records.length, 'configurations,', live.size, 'vendor records')
