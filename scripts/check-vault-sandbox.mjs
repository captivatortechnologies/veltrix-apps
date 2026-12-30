// Exercise the shipped handlers against a fresh loopback-only Vault dev server.
// Usage: VAULT_BIN=/path/to/vault node scripts/check-vault-sandbox.mjs
// Existing Vault profiles, tokens and targets are never used.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareRunners } from './vendor-runners.mjs'
import assert from 'node:assert/strict'

const dir = fileURLToPath(new URL('../apps/hashicorp-vault/', import.meta.url))
const cases = {
  'pki-roles': { mount: 'pki', name: 'test-role', allowedDomains: ['example.test'], allowSubdomains: true },
  'transit-keys': { mount: 'transit', name: 'qa-key', type: 'aes256-gcm96' },
  'identity-aliases': { kind: 'entity', name: 'qa-user' },
  'mfa-login-enforcement': { name: 'qa-mfa', authMethodTypes: ['userpass'] },
  'lease-count-quotas': { name: 'qa-limit', path: 'secret/', maxLeases: 100 },
  'sentinel-policies': {
    name: 'qa-sentinel',
    scope: 'rgp',
    policy: 'main = rule { true }',
    enforcementLevel: 'advisory',
  },
  policies: { name: 'sample', policy: 'path "secret/data/sample" { capabilities = ["read"] }' },
  'password-policies': {
    name: 'example',
    policy: 'length = 20\nrule "charset" { charset = "abcdef0123456789" }',
  },
  'identity-entities': { name: 'example', metadataJson: '{"team":"qa"}', policies: ['default'] },
  'identity-groups': { name: 'example', type: 'internal', policies: ['default'] },
  'secret-mounts': { path: 'sample', type: 'kv', kvVersion: '2', description: 'QA' },
  'auth-methods': { path: 'sample', type: 'userpass' },
  'rate-limit-quotas': { name: 'example', path: 'secret/', rate: 500, interval: '1s' },
}
const imports = Object.keys(cases).flatMap((id, i) =>
  ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback'].map(
    (k) => 'export {default as ' + k + i + '} from "./config-types/' + id + '/' + k + '.ts"',
  ),
)
const bundle = await build({
  stdin: { contents: imports.join('\n'), resolveDir: dir },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const handlers = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)
const temp = mkdtempSync(join(tmpdir(), 'veltrix-vault-'))
const socket = createServer()
socket.listen(0, '127.0.0.1')
await once(socket, 'listening')
const port = socket.address().port
await new Promise((resolve) => socket.close(resolve))
const url = 'http://127.0.0.1:' + port
const token = randomUUID()
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|TEMP|TMP|HOME|USERPROFILE)$/i.test(k)),
)
const server = spawn(
  process.env.VAULT_BIN || 'vault',
  ['server', '-dev', '-dev-no-store-token', '-dev-listen-address=127.0.0.1:' + port],
  {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...env, VAULT_DEV_ROOT_TOKEN_ID: token, VAULT_DISABLE_MLOCK: 'true', CHECKPOINT_DISABLE: '1' },
  },
)
let ready = false,
  launchError
server.on('error', (err) => {
  launchError = err
})
server.stdout.on('data', (data) => {
  if (data.toString().includes('Vault server started')) ready = true
})
const results = []
try {
  const checkRunners = await prepareRunners('hashicorp-vault', cases, dir, temp)
  for (let i = 0; i < 200 && !ready && server.exitCode === null && !launchError; i++) await delay(100)
  if (launchError) throw launchError
  assert.ok(ready, 'Local server did not start')
  const health = await fetch(url + '/v1/sys/health', { redirect: 'error' })
  assert.equal(health.status, 200)
  const { version } = await health.json()
  console.log('Vault', version)
  async function setup(path, body) {
    const res = await fetch(url + '/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Vault-Token': token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      redirect: 'error',
    })
    assert.ok(res.ok, path + ' failed with ' + res.status)
    return res.status === 204 ? null : (await res.json()).data
  }
  for (const type of ['transit', 'pki']) await setup('sys/mounts/' + type, { type })
  await setup('sys/auth/qa', { type: 'userpass' })
  const entity = await setup('identity/entity', { name: 'qa-entity' })
  const mounts = await setup('sys/auth')
  Object.assign(cases['identity-aliases'], { canonicalId: entity.id, mountAccessor: mounts['qa/'].accessor })
  const method = await setup('identity/mfa/method/totp', { issuer: 'VeltrixQA' })
  cases['mfa-login-enforcement'].mfaMethodIds = [method.method_id]
  for (const [i, [id, fields]] of Object.entries(cases).entries()) {
    const steps = []
    const result = { id: 'hashicorp-vault/' + id, steps }
    results.push(result)
    const items = [{ id: 'sample', name: 'sample', fields }]
    const canvas = { id: 'v1', canvasId: 'sample', items, sections: items }
    const ctx = {
      canvas,
      deployedConfig: canvas,
      component: {
        id: 'sample',
        hostname: url,
        port: String(port),
        type: ['vault-cluster'],
        toolId: 'hashicorp-vault',
      },
      credential: { apiToken: token },
      settings: {},
    }
    const call = (name, patch = {}) => handlers[name + i]({ ...ctx, ...patch })
    const check = (step, ok, detail) => {
      assert.ok(ok, step + ' failed ' + (detail || ''))
      steps.push(step)
    }
    try {
      const valid = await call('validate')
      check('Validate', valid.valid, JSON.stringify(valid.errors))
      const run = await call('deploy')
      const enterprise = {
        'lease-count-quotas': 'sys/quotas/lease-count/qa-limit',
        'sentinel-policies': 'sys/policies/rgp/qa-sentinel',
      }[id]
      if (enterprise && !run.success && /Vault Enterprise feature.*404/.test(run.message)) {
        const verify = await fetch(url + '/v1/' + enterprise, {
          headers: { 'X-Vault-Token': token },
          redirect: 'error',
        })
        assert.equal(verify.status, 404)
        result.ok = false
        result.blocked = 'vault-enterprise'
        console.log(id, 'requires Vault Enterprise')
        continue
      }
      check('Deploy', run.success, run.message)
      const health = await call('healthCheck')
      check('Health', health.healthy && health.score === 100, JSON.stringify(health.checks))
      const clean = await call('driftDetect')
      check('Read back', clean.checked !== false && !clean.hasDrift, JSON.stringify(clean.diffs))
      result.runners = await checkRunners(id, ctx)
      if (id === 'policies') {
        const endpoint = url + '/v1/sys/policies/acl/sample'
        const headers = { 'X-Vault-Token': token, 'Content-Type': 'application/json' }
        const read = async () => (await (await fetch(endpoint, { headers })).json()).data.policy
        const changed = 'path "secret/data/sample" { capabilities = ["deny"] }'
        check(
          'Manual change',
          (await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ policy: changed }) })).ok,
        )
        const drift = await call('driftDetect')
        check('Drift detected', drift.hasDrift && drift.diffs.some((d) => d.field === 'sample.policy'))
        result.driftRunners = await checkRunners(id, ctx, true)
        const repair = await call('deploy')
        check('Recover', repair.success && (await read()) === fields.policy)
        const undo = await call('rollback', { rollbackData: repair.rollbackData })
        check('Restore prior value', undo.success && (await read()) === changed)
        const denied = await call('deploy', { credential: { apiToken: 'invalid-test-token' } })
        check('Refuse invalid connection', !denied.success && (await read()) === changed)
      }
      const undo = await call('rollback', { rollbackData: run.rollbackData })
      check('Roll back', undo.success, undo.message)
      const after = await call('driftDetect')
      check(
        'Verify removal',
        after.checked !== false && after.diffs.some((d) => d.actual === 'missing' || d.actual === 'absent'),
        JSON.stringify(after.diffs),
      )
      result.ok = true
    } catch (err) {
      result.ok = false
      result.error = err.message.replaceAll(token, '[redacted]').slice(0, 250)
      process.exitCode = 1
    }
    console.log(id, steps.length, result.error || 'passed')
  }
  if (process.env.VAULT_RESULTS)
    writeFileSync(
      process.env.VAULT_RESULTS,
      JSON.stringify({ version, recorded: new Date().toISOString(), results }, null, 2),
    )
} finally {
  if (server.pid && server.exitCode === null) {
    const end = once(server, 'exit')
    server.kill()
    await end
  }
  rmSync(temp, { recursive: true, force: true })
}
