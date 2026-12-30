// Run against a fresh copy of an unpacked Keycloak 26 server (Java 21).
// KEYCLOAK_DIST names the distribution directory. No existing server is used.
import { build } from 'esbuild'
import { spawn, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { cpSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'

const dir = fileURLToPath(new URL('../apps/keycloak/', import.meta.url))
const dist = process.env.KEYCLOAK_DIST
assert.ok(dist, 'Provide KEYCLOAK_DIST pointing to an unpacked distribution')
const cases = {
  'realm-roles': { name: 'qa-reader', description: 'Baseline', composite: false },
  groups: { name: 'qa-group', attributes: { team: 'testing' }, realmRoles: ['qa-reader'] },
  clients: {
    clientId: 'qa-app',
    name: 'QA app',
    protocol: 'openid-connect',
    publicClient: true,
    enabled: true,
    standardFlowEnabled: true,
    redirectUris: ['https://sample.invalid/callback'],
  },
  'client-roles': { clientId: 'qa-app', name: 'qa-view', description: 'View reports' },
  'client-scopes': {
    name: 'qa-scope',
    protocol: 'openid-connect',
    description: 'QA scope',
    realmDefault: 'optional',
  },
  'protocol-mappers': {
    targetType: 'client',
    targetRef: 'qa-app',
    name: 'qa-mapper',
    protocol: 'openid-connect',
    protocolMapper: 'oidc-usermodel-attribute-mapper',
    config: { 'user.attribute': 'team', 'claim.name': 'team', 'id.token.claim': 'true' },
  },
  'authentication-flows': { alias: 'qa-flow', providerId: 'basic-flow', description: 'Test flow' },
  'client-profiles': { name: 'qa-profile', description: 'Test profile', executors: '[]' },
  'client-policies': {
    name: 'qa-policy',
    description: 'Test policy',
    enabled: false,
    conditions: '[]',
    profiles: ['qa-profile'],
  },
  'identity-providers': {
    alias: 'qa-provider',
    providerId: 'oidc',
    enabled: false,
    displayName: 'QA provider',
    config: {
      clientId: 'qa',
      authorizationUrl: 'https://sample.invalid/auth',
      tokenUrl: 'https://sample.invalid/token',
    },
  },
  'identity-provider-mappers': {
    alias: 'qa-provider',
    name: 'qa-attribute',
    identityProviderMapper: 'oidc-user-attribute-idp-mapper',
    config: { claim: 'team', 'user.attribute': 'team' },
  },
  'user-federation': {
    name: 'qa-directory',
    providerType: 'ldap',
    enabled: false,
    editMode: 'READ_ONLY',
    connectionUrl: 'ldap://directory.invalid',
    usersDn: 'ou=users,dc=example,dc=invalid',
    authType: 'none',
    usernameLdapAttribute: 'uid',
    rdnLdapAttribute: 'uid',
    uuidLdapAttribute: 'entryUUID',
    userObjectClasses: 'person',
    vendor: 'other',
    searchScope: '2',
  },
  authorization: { clientId: 'qa-resource', kind: 'scope', name: 'qa-read', displayName: 'QA read' },
  'default-roles': { realmRoles: ['qa-reader'], clientRoles: '{}' },
  'required-actions': {
    alias: 'UPDATE_PASSWORD',
    name: 'QA update',
    enabled: true,
    defaultAction: false,
    priority: 32,
  },
  'realm-settings': { accessTokenLifespan: 347, rememberMe: true },
}
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SYSTEMROOT|TEMP|TMP|HOME|USERPROFILE|JAVA_HOME)$/i.test(k),
  ),
)
const temp = mkdtempSync(join(tmpdir(), 'veltrix-keycloak-'))
const home = join(temp, 'server')
const password = randomUUID(),
  username = 'sandbox-' + randomUUID().slice(0, 8)
const credential = { username, password }
const realm = 'sample'
const results = []
let server
try {
  for (const folder of ['lib', 'conf', 'themes', 'providers'])
    cpSync(join(dist, folder), join(home, folder), { recursive: true })
  const imports = Object.keys(cases).flatMap((id, i) =>
    ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback'].map(
      (h) => 'export {default as ' + h + i + '} from "./config-types/' + id + '/' + h + '.ts"',
    ),
  )
  imports.push('export * from "./lib/keycloakApi.ts"')
  const out = join(temp, 'handlers.cjs')
  await build({
    stdin: { contents: imports.join('\n'), resolveDir: dir },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: out,
  })
  const api = createRequire(import.meta.url)(out)
  const checkRunners = await prepareRunners('keycloak', cases, dir, temp)
  const store = join(temp, 'localhost.p12')
  execFileSync(
    'keytool',
    [
      '-genkeypair',
      '-alias',
      'local',
      '-keyalg',
      'RSA',
      '-keysize',
      '2048',
      '-validity',
      '1',
      '-storetype',
      'PKCS12',
      '-keystore',
      store,
      '-storepass:env',
      'KS_PASSWORD',
      '-dname',
      'CN=localhost',
      '-ext',
      'SAN=ip:127.0.0.1',
    ],
    { env: { ...env, KS_PASSWORD: password }, windowsHide: true, stdio: 'pipe' },
  )
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  const base = 'https://127.0.0.1:' + port
  const ctx = {
    component: {
      id: 'sample',
      hostname: '127.0.0.1',
      port: String(port),
      type: ['keycloak-server'],
      toolId: 'keycloak',
    },
    credential,
    connectivity: { httpsUrl: base },
    settings: { realm, auth_realm: 'master' },
  }
  const args = [
    '-Xms64m',
    '-Xmx512m',
    '-XX:ActiveProcessorCount=3',
    ...['java.util', 'java.util.concurrent', 'java.security', 'java.lang'].map(
      (n) => '--add-opens=java.base/' + n + '=ALL-UNNAMED',
    ),
    '-Djava.util.concurrent.ForkJoinPool.common.threadFactory=io.quarkus.bootstrap.forkjoin.QuarkusForkJoinWorkerThreadFactory',
    '-Dkc.home.dir=' + home,
    '-Djboss.server.config.dir=' + join(home, 'conf'),
    '-Dkeycloak.theme.dir=' + join(home, 'themes'),
    '-cp',
    join(home, 'lib', 'quarkus-run.jar'),
    'io.quarkus.bootstrap.runner.QuarkusEntryPoint',
    'start-dev',
    '--db=dev-mem',
    '--http-host=127.0.0.1',
    '--http-enabled=false',
    '--https-port=' + port,
    '--https-key-store-file=' + store,
  ]
  let log = '',
    launchError
  for (let attempt = 0; attempt < 2; attempt++) {
    log = ''
    server = spawn('java', attempt ? ['-Dkc.config.built=true', ...args] : args, {
      cwd: home,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...env,
        KC_BOOTSTRAP_ADMIN_USERNAME: username,
        KC_BOOTSTRAP_ADMIN_PASSWORD: password,
        KC_HTTPS_KEY_STORE_PASSWORD: password,
      },
    })
    const collect = (chunk) => {
      log = (log + chunk.toString()).slice(-3500)
    }
    server.stdout.on('data', collect)
    server.stderr.on('data', collect)
    server.on('error', (e) => {
      launchError = e
    })
    for (
      let i = 0;
      i < 480 && !launchError && server.exitCode === null && !log.includes('Listening on:');
      i++
    )
      await delay(250)
    if (launchError) throw launchError
    if (server.exitCode !== 10) break
  }
  assert.ok(log.includes('Listening on:'), log.replaceAll(password, '[redacted]').slice(-1100))
  const token = await api.fetchAdminToken(base, 'master', credential)
  assert.ok(token.token, 'Cannot initialize test realm')
  const headers = { Authorization: 'Bearer ' + token.token, 'Content-Type': 'application/json' }
  const version = JSON.parse((await api.keycloakRequest(base + '/admin/serverinfo', { headers })).body)
    .systemInfo.version
  console.log('Keycloak', version)
  const init = await api.keycloakRequest(base + '/admin/realms', {
    method: 'POST',
    headers,
    body: JSON.stringify({ realm, enabled: true }),
  })
  assert.equal(init.status, 201)
  const admin = api.buildAdminClient(ctx)
  assert.ok(
    (
      await admin.post('/clients', {
        clientId: 'qa-resource',
        serviceAccountsEnabled: true,
        authorizationServicesEnabled: true,
        publicClient: false,
      })
    ).ok,
  )
  const read = async (path) => {
    const res = await admin.get(path)
    assert.ok(res.ok, 'Read ' + path + ' returned ' + res.status + ' ' + res.body.slice(0, 120))
    return JSON.parse(res.body)
  }
  const clientId = async (name) => (await read('/clients?clientId=' + name))[0].id
  // Check creation and cleanup independently, including collection-backed resources.
  const observed = {
    'realm-roles': async () => (await read('/roles')).some((x) => x.name === 'qa-reader'),
    groups: async () => (await read('/groups')).some((x) => x.name === 'qa-group'),
    clients: async () => (await read('/clients?clientId=qa-app')).length === 1,
    'client-roles': async () =>
      (await read('/clients/' + (await clientId('qa-app')) + '/roles')).some((x) => x.name === 'qa-view'),
    'client-scopes': async () => (await read('/client-scopes')).some((x) => x.name === 'qa-scope'),
    'protocol-mappers': async () =>
      (await read('/clients/' + (await clientId('qa-app')) + '/protocol-mappers/models')).some(
        (x) => x.name === 'qa-mapper',
      ),
    'authentication-flows': async () =>
      (await read('/authentication/flows')).some((x) => x.alias === 'qa-flow'),
    'client-profiles': async () =>
      (await read('/client-policies/profiles')).profiles.some((x) => x.name === 'qa-profile'),
    'client-policies': async () =>
      (await read('/client-policies/policies')).policies.some((x) => x.name === 'qa-policy'),
    'identity-providers': async () =>
      (await read('/identity-provider/instances')).some((x) => x.alias === 'qa-provider'),
    'identity-provider-mappers': async () =>
      (await read('/identity-provider/instances/qa-provider/mappers')).some((x) => x.name === 'qa-attribute'),
    'user-federation': async () => (await read('/components')).some((x) => x.name === 'qa-directory'),
    authorization: async () =>
      (await read('/clients/' + (await clientId('qa-resource')) + '/authz/resource-server/scope')).some(
        (x) => x.name === 'qa-read',
      ),
    'default-roles': async () =>
      (await read('/roles/default-roles-sample/composites'))
        .map((x) => x.id)
        .sort()
        .join(','),
    'required-actions': async () => (await read('/authentication/required-actions/UPDATE_PASSWORD')).priority,
    'realm-settings': async () => (await read('')).accessTokenLifespan,
  }
  const undo = []
  function fail(result, error) {
    result.ok = false
    result.error = error.message.replaceAll(password, '[redacted]').slice(0, 650)
    process.exitCode = 1
    console.log(result.id, result.error)
  }
  for (const [i, [id, fields]] of Object.entries(cases).entries()) {
    const steps = [],
      result = { id: 'keycloak/' + id, steps, ok: true }
    results.push(result)
    const items = [{ id: 'sample', name: 'Sample', fields }]
    const canvas = { id: 'v1', canvasId: 'sample', version: 1, items, sections: items }
    const input = { ...ctx, canvas, deployedConfig: canvas }
    const call = (name, patch = {}) => api[name + i]({ ...input, ...patch })
    function check(step, ok, detail) {
      assert.ok(ok, step + ' failed ' + (detail || ''))
      steps.push(step)
    }
    try {
      const valid = await call('validate')
      check('Validate', valid.valid, JSON.stringify(valid.errors))
      const before = await observed[id]()
      const run = await call('deploy')
      check('Deploy', run.success, run.message)
      undo.push(async () => {
        try {
          const back = await call('rollback', { rollbackData: run.rollbackData })
          check('Roll back', back.success, back.message)
          check('Verify restoration', (await observed[id]()) === before)
        } catch (e) {
          fail(result, e)
        }
      })
      check('Read back', (await observed[id]()) !== before)
      const health = await call('healthCheck')
      check('Health', health.healthy && health.score === 100)
      const clean = await call('driftDetect')
      check(
        'Compare deployed fields',
        clean.checked !== false && !clean.hasDrift,
        JSON.stringify(clean.diffs),
      )
      result.runners = await checkRunners(id, input)
      if (id === 'groups') {
        const group = (await read('/groups?search=qa-group')).find(g => g.name === fields.name)
        const path = '/groups/' + group.id
        const edited = [{ ...items[0], fields: { ...fields, attributes: { team: 'changed' }, realmRoles: ['qa-missing'] } }]
        const failed = await call('deploy', { canvas: { ...canvas, items: edited, sections: edited } })
        check('Partial failure detected', !failed.success && (await read(path)).attributes.team[0] === 'changed')
        const restored = await call('rollback', { rollbackData: failed.rollbackData })
        check('Restore group attributes', restored.success && (await read(path)).attributes.team[0] === 'testing')
        const roles = await read(path + '/role-mappings/realm')
        check('Verify restored roles', roles.length === 1 && roles[0].name === 'qa-reader')
      }
      if (id === 'realm-roles') {
        const role = await read('/roles/qa-reader')
        check('Manual change', (await admin.put('/roles/qa-reader', { ...role, description: 'Manual' })).ok)
        const drift = await call('driftDetect')
        check('Drift detected', drift.hasDrift && drift.diffs.some((d) => d.actual === 'Manual'))
        result.driftRunners = await checkRunners(id, input, true)
        const repair = await call('deploy')
        check('Recover', repair.success && (await read('/roles/qa-reader')).description === 'Baseline')
        const revert = await call('rollback', { rollbackData: repair.rollbackData })
        check(
          'Restore prior value',
          revert.success && (await read('/roles/qa-reader')).description === 'Manual',
        )
        check(
          'Reapply baseline',
          (await call('deploy')).success && (await read('/roles/qa-reader')).description === 'Baseline',
        )
      }
    } catch (e) {
      fail(result, e)
    }
  }
  for (const reverse of undo.reverse()) await reverse()
  console.log('Passed', results.filter((r) => r.ok).length, 'of', results.length, 'configurations')
  if (process.env.KEYCLOAK_RESULTS)
    writeFileSync(process.env.KEYCLOAK_RESULTS, JSON.stringify({ version, recorded: new Date().toISOString(), results }, null, 2))
} finally {
  if (server?.pid && server.exitCode === null) {
    const end = once(server, 'exit')
    server.kill()
    await end
  }
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
}
