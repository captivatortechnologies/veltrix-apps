// Explicitly opt in to these bounded tests in a dedicated Okta Integrator org.
// No account enrollment, IdP, domain, external service or sign-in policy is changed.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
const org = process.env.OKTA_TEST_ORG
assert.match(org, /^https:\/\/integrator-\d+\.okta\.com$/)
const test = process.argv[2]
assert.ok(
  ['--feature', '--inactive-authenticator', '--inactive-label'].includes(test) &&
    process.env.OKTA_WRITE_REPORT,
)
const token = readFileSync(process.env.OKTA_TEST_TOKEN_FILE, 'utf8').trim()
assert.ok(/^[a-zA-Z0-9_-]{20,200}$/.test(token))
const original = globalThis.fetch
const feature = test === '--feature'
const label = test === '--inactive-label'
const id = feature ? 'features' : 'authenticators'
const name = 'Event Hook Filtering'
const row = { id, recorded: new Date(), writes: [], mode: feature || label ? 'change' : 'same-value' }
const root = resolve('apps/okta-identity/config-types', id)
const dir = mkdtempSync(join(tmpdir(), 'veltrix-bounded-'))
const req = createRequire(import.meta.url)
const base = org + '/api/v1'
async function read(path) {
  const res = await original(base + path, {
    headers: { Authorization: 'SSWS ' + token, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) throw Error('Read failed: HTTP ' + res.status)
  return res.json()
}
const strip = (a) => {
  const { id, status, created, lastUpdated, _links, _embedded, ...rest } = a
  return rest
}
const phases = ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback']
try {
  await build({
    entryPoints: phases.map((p) => join(root, p + '.ts')),
    outdir: dir,
    platform: 'node',
    bundle: true,
  })
  const all = await read('/' + id)
  const matches = all.filter((r) => (feature ? r.name === name : r.key === 'security_question'))
  assert.equal(matches.length, 1)
  const target = matches[0]
  assert.match(target.id, /^[\w-]+$/)
  const path = '/' + id + '/' + target.id
  const current = () => read(path)
  const before = await current()
  assert.equal(before.status, feature ? 'DISABLED' : 'INACTIVE')
  assert.equal(before.id, target.id)
  const unchanged = (r) =>
    r.id === before.id && r.status === before.status && isDeepStrictEqual(strip(r), strip(before))
  if (feature) {
    assert.equal(before.name, name)
    assert.equal(before.type, 'self-service')
    for (const check of [path + '/dependencies', path + '/dependents', '/eventHooks'])
      assert.equal((await read(check)).length, 0)
  } else {
    assert.equal(before.key, 'security_question')
  }
  const fields = feature
    ? { name, status: 'ENABLED', forceDependencies: false }
    : {
        name: label ? 'Veltrix QA security question' : before.name,
        key: before.key,
        status: before.status,
        settingsJson: JSON.stringify(before.settings),
      }
  if (label) assert.ok(before.name && before.name !== fields.name)
  const expected = { ...strip(before), name: fields.name }
  const isTestLabel = (r) =>
    label && r.id === before.id && r.status === 'INACTIVE' && isDeepStrictEqual(strip(r), expected)
  const canvas = { canvasId: 'okta-bounded', version: 1, sections: [{ id: 'test', name: 'test', fields }] }
  const ctx = {
    component: { hostname: new URL(org).hostname, id: 'qa', type: ['okta-org'] },
    credential: { apiToken: token },
    canvas,
    deployedConfig: canvas,
    platform: { getLatestDeployment: async () => null },
    settings: {},
  }
  let phase,
    rollbackData,
    attempted = false
  const run = async (p, extra = {}) => {
    phase = p
    return req(join(dir, p + '.js')).default({ ...ctx, ...extra })
  }
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url)
    assert.ok(u.origin === org && u.pathname.startsWith('/api/v1/'))
    const method = opts.method || 'GET'
    if (method === 'GET') return original(url, { ...opts, redirect: 'error' })
    const undo = phase === 'rollback'
    assert.ok(undo || phase === 'deploy')
    assert.equal(u.search, '')
    assert.equal(method, feature ? 'POST' : 'PUT')
    assert.equal(u.pathname, '/api/v1' + path + (feature ? (undo ? '/DISABLE' : '/ENABLE') : ''))
    const live = await current()
    if (!feature) {
      assert.ok(
        (unchanged(live) || (undo && isTestLabel(live))) &&
          isDeepStrictEqual(JSON.parse(opts.body), undo ? strip(before) : expected),
        'Changed authenticator body refused',
      )
    } else if (!undo) {
      assert.ok(unchanged(live))
      assert.equal((await read('/eventHooks')).length, 0)
    }
    if (!undo) attempted = true
    const res = await original(url, { ...opts, redirect: 'error' })
    row.writes.push({
      phase,
      method,
      status: res.status,
      ...(!res.ok ? { error: (await res.clone().json()).errorCode } : {}),
    })
    return res
  }
  try {
    const v = await run('validate')
    row.valid = v.valid
    if (!row.valid) row.validation = v.errors.map((x) => x.code)
    assert.ok(row.valid)
    const d = await run('deploy')
    row.deploy = d.success
    rollbackData = d.rollbackData
    if (d.success) {
      const after = await current()
      row.read = feature ? after.status === 'ENABLED' : label ? isTestLabel(after) : unchanged(after)
      row.health = (await run('healthCheck')).healthy
      const drift = await run('driftDetect')
      row.clean = drift.checked !== false && !drift.hasDrift
    }
  } finally {
    try {
      if (attempted && rollbackData && (row.deploy || (feature && (await current()).status === 'ENABLED'))) {
        row.rolledBack = (await run('rollback', { rollbackData })).success
      }
    } finally {
      globalThis.fetch = original
      if (attempted && feature && (await current()).status === 'ENABLED') {
        const fallback = await original(base + path + '/DISABLE', {
          method: 'POST',
          headers: {
            Authorization: 'SSWS ' + token,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          redirect: 'error',
        })
        row.fallbackStatus = fallback.status
      }
      if (label && attempted && isTestLabel(await current())) {
        const fallback = await original(base + path, {
          method: 'PUT',
          headers: {
            Authorization: 'SSWS ' + token,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(strip(before)),
          redirect: 'error',
        })
        row.fallbackStatus = fallback.status
      }
      row.restored = unchanged(await current())
      if ((feature || label) && row.restored && row.deploy)
        row.driftAfterRollback = (await run('driftDetect')).hasDrift
    }
  }
  if (!row.restored || !row.rolledBack || !row.clean || !row.read || !row.health) process.exitCode = 1
} catch (e) {
  row.failure = e.code || e.name
  process.exitCode = 1
} finally {
  globalThis.fetch = original
  writeFileSync(process.env.OKTA_WRITE_REPORT, JSON.stringify(row, null, 2))
  console.log(JSON.stringify(row))
  rmSync(dir, { recursive: true, force: true })
}
