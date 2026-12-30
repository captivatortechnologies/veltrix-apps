// Offline integration drill. All requests are intercepted and use synthetic credentials.
// Run from veltrix-apps with node scripts/check-okta-promotion.mjs ../Veltrix ../veltrix-community
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const cwd = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const inactive = { status: 'INACTIVE' },
  name = 'QA-item',
  uri = 'https://integration.example.test/receive'
const json = JSON.stringify
const types = {
  'app-scope-grants': { appId: '@app', scopeId: 'okta.groups.read' },
  authenticators: { key: 'okta_email', name: 'Email', status: 'ACTIVE' },
  brands: { name, removePoweredByOkta: true },
  captcha: { name, type: 'HCAPTCHA', siteKey: 'synthetic', secretKey: 'fixture', enabledPages: ['SIGN_IN'] },
  'custom-admin-roles': { label: name, description: 'QA role', permissions: ['okta.users.read'] },
  'custom-domains': {
    domain: 'login.example.test',
    brandId: '@brand',
    certificateSourceType: 'OKTA_MANAGED',
  },
  'email-domains': { domain: 'mail.example.test', brandId: '@brand', displayName: 'QA', userName: 'notice' },
  'event-hooks': {
    name,
    ...inactive,
    uri,
    authHeaderKey: 'Authorization',
    authHeaderValue: 'fixture',
    eventItems: ['user.lifecycle.create'],
  },
  features: { name: 'Okta Verify Number Challenge', status: 'ENABLED', forceDependencies: false },
  'group-push': { appId: '@app', sourceGroupId: '@group', targetGroupId: 'external1' },
  idps: {
    name,
    ...inactive,
    type: 'OIDC',
    protocolJson: json({
      type: 'OIDC',
      endpoints: { authorization: { url: uri } },
      scopes: ['openid'],
      credentials: { client: { client_id: 'test', client_secret: 'fixture' } },
    }),
    policyJson: json({
      provisioning: { action: 'AUTO' },
      subject: { matchType: 'USERNAME', userNameTemplate: { template: 'idpuser.email' } },
    }),
  },
  'inline-hooks': { name, ...inactive, type: 'com.okta.oauth2.tokens.transform', channelType: 'HTTP', uri },
  'linked-objects': {
    primaryName: 'manager',
    primaryTitle: 'Manager',
    associatedName: 'reports',
    associatedTitle: 'Reports',
  },
  'log-streams': {
    name,
    ...inactive,
    type: 'aws_eventbridge',
    settingsJson: json({ accountId: '123456789012', eventSourceName: 'test-stream', region: 'us-east-1' }),
  },
  policies: { name, ...inactive, type: 'OKTA_SIGN_ON', description: 'QA rule', groupIncludeIds: ['@group'] },
  'profile-mappings': {
    sourceId: '@app',
    targetId: '@type',
    propertiesJson: json({ department: { expression: 'appuser.department', pushStatus: 'PUSH' } }),
  },
  'profile-schemas': {
    schemaType: 'user',
    attributesJson: json({ testLevel: { type: 'string', title: 'Test level', required: false } }),
  },
  'rate-limit-settings': {
    adminNotificationsEnabled: true,
    perClientDefaultMode: 'ENFORCE',
    perClientLoginPageMode: 'INHERIT',
    perClientOAuth2AuthorizeMode: 'INHERIT',
    perClientOIEAppIntentMode: 'INHERIT',
  },
  'resource-set-bindings': { resourceSet: '@set', role: '@role', members: ['@group'] },
  'sms-templates': { name, type: 'SMS_VERIFY_CODE', template: 'Test code: ${code}' },
  'threat-insight': { action: 'audit', excludeZones: ['@zone'] },
  'trusted-origins': { name, origin: 'https://example.test', scopes: ['CORS'], ...inactive },
}
const refs = {
  app: ['apps', '0oa'],
  type: ['user-types', 'oty'],
  brand: ['brands', 'brd'],
  group: ['groups', '00g'],
  set: ['resource-sets', 'irs'],
  role: ['custom-admin-roles', 'cr0'],
  zone: ['network-zones', 'nzo'],
}
const parents = Object.entries(refs).map(([key, [entityType, prefix]], i) => ({
  key,
  entityType,
  prefix,
  id: '00000000-0000-4000-a000-00000000000' + i,
  sections: [],
  status: 'DEPLOYED',
  name: key,
}))
const fieldsOf = (fields) =>
  JSON.parse(json(fields), (k, v) =>
    typeof v === 'string' && v.startsWith('@') ? 'canvas:' + parents.find((p) => p.key === v.slice(1)).id : v,
  )
async function bundle(contents, resolveDir) {
  const res = await build({
    stdin: { contents, resolveDir, loader: 'ts' },
    platform: 'node',
    format: 'cjs',
    bundle: true,
    write: false,
    logLevel: 'silent',
  })
  const output = { exports: {} }
  new Function('module', 'require', res.outputFiles[0].text)(output, createRequire(import.meta.url))
  return output.exports
}
const app = await bundle(
  `export * from './lib/__tests__/fakeOkta';export const handlers={` +
    Object.keys(types)
      .map(
        (t) =>
          JSON.stringify(t) +
          ':{' +
          ['deploy', 'validate', 'rollback', 'healthCheck']
            .map((k) => k + ':require("./config-types/' + t + '/' + k + '").default')
            .join(',') +
          '}',
      )
      .join(',') +
    '}',
  resolve(cwd, 'apps/okta-identity'),
)
function tenant(suffix) {
  const host = 'qa-' + suffix + '.okta.com',
    token = 'simulation-' + suffix
  const ids = Object.fromEntries(parents.map((p) => [p.key, p.prefix + suffix]))
  const mapping = { id: 'prm' + suffix, source: { id: ids.app }, target: { id: ids.type }, properties: {} }
  const store = {
    ['/features/ft' + suffix]: {
      id: 'ft' + suffix,
      name: types.features.name,
      status: 'DISABLED',
      type: 'self-service',
    },
    ['/authenticators/aut' + suffix]: {
      id: 'aut' + suffix,
      key: 'okta_email',
      type: 'email',
      name: 'Email',
      status: 'INACTIVE',
    },
    '/org/captcha': { captchaId: null, enabledPages: [] },
    '/meta/schemas/user/default': { definitions: { custom: { type: 'object', properties: {} } } },
    '/rate-limit-settings/admin-notifications': { notificationsEnabled: false },
    '/rate-limit-settings/per-client': {
      defaultMode: 'DISABLE',
      useCaseModeOverrides: { LOGIN_PAGE: 'INHERIT', OAUTH2_AUTHORIZE: 'INHERIT', OIE_APP_INTENT: 'INHERIT' },
    },
    '/threats/configuration': { action: 'none', excludeZones: [] },
    ['/mappings/' + mapping.id]: mapping,
  }
  const initial = structuredClone(store),
    calls = []
  let seq = 0
  function handle(path, m, b, q) {
    const ok = (data, status = 200) => new Response(status === 204 ? null : json(data), { status })
    const missing = () => ok({ errorCode: 'E0000007', errorSummary: 'Not found' }, 404)
    const values = () =>
      Object.keys(store)
        .filter((k) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'))
        .map((k) => store[k])
    if (m === 'GET') {
      if (path === '/groups/' + ids.group) return ok({ id: ids.group, type: 'OKTA_GROUP' })
      if (path === '/org') return ok({ id: 'org' + suffix, status: 'ACTIVE' })
      if (store[path]) return ok(store[path])
      if (path === '/domains') return ok({ domains: values() })
      if (path === '/iam/roles') return ok({ roles: values() })
      if (path.endsWith('/permissions')) return ok({ permissions: values() })
      if (path.endsWith('/members')) return ok({ members: values() })
      if (
        [
          '/authenticators',
          '/brands',
          '/captchas',
          '/email-domains',
          '/eventHooks',
          '/features',
          '/idps',
          '/inlineHooks',
          '/meta/schemas/user/linkedObjects',
          '/logStreams',
          '/policies',
          '/mappings',
          '/templates/sms',
          '/trustedOrigins',
        ].includes(path) ||
        /\/(themes|grants|rules|mappings)$/.test(path)
      )
        return ok(values())
      return missing()
    }
    if (m === 'DELETE') {
      if (!store[path]) return missing()
      for (const key of Object.keys(store)) if (key === path || key.startsWith(path + '/')) delete store[key]
      return ok({}, 204)
    }
    const transition = path.match(/^(.+?)\/(?:lifecycle\/)?(activate|deactivate|ENABLE|DISABLE)$/)
    if (transition) {
      const obj = store[transition[1]]
      if (!obj) return missing()
      obj.status = { activate: 'ACTIVE', deactivate: 'INACTIVE', ENABLE: 'ENABLED', DISABLE: 'DISABLED' }[
        transition[2]
      ]
      return ok(obj)
    }
    if (path.startsWith('/mappings/') || path.startsWith('/meta/schemas/user/default')) {
      const data = store[path]
      const prop = (o) => o.definitions?.custom?.properties || o.properties
      for (const [k, v] of Object.entries(prop(b)))
        if (v === null || (v.expression === null && v.pushStatus === null)) delete prop(data)[k]
        else prop(data)[k] = v
      return ok(data)
    }
    if (m === 'PUT' || path === '/threats/configuration') {
      if (!store[path]) return missing()
      store[path] = { ...store[path], ...b }
      return ok(store[path])
    }
    if (m === 'POST') {
      if (path.includes('/permissions/')) {
        store[path] = { label: path.split('/').pop() }
        return ok({}, 204)
      }
      const id = 'mock' + suffix + ++seq,
        key = b.primary?.name || b.role || id
      const row = { ...b, id }
      if (path === '/meta/schemas/user/linkedObjects') delete row.id
      if (path.endsWith('/mappings')) row.status = 'INACTIVE'
      if (
        ['/policies', '/eventHooks', '/inlineHooks', '/trustedOrigins', '/logStreams', '/idps'].includes(path)
      )
        row.status = 'ACTIVE'
      if (path.endsWith('/bindings')) {
        for (const [i, href] of b.members.entries()) {
          assert.equal(href, 'https://' + host + '/api/v1/groups/' + ids.group)
          store[path + '/' + key + '/members/' + i] = { id: 'member' + i, _links: { self: { href } } }
        }
      }
      store[path + '/' + key] = row
      return ok(row, 201)
    }
    throw Error('Unhandled request ' + path)
  }
  return { store, initial, calls, host, ids, token, handle }
}

async function exercise(platform, type, fields) {
  const envs = { source: tenant('source'), destination: tenant('destination') }
  const cfg = {
    id: 'canvas-1',
    name: 'Simulation',
    entityType: type,
    toolType: 'okta-identity',
    version: 1,
    customerId: 'qa',
    status: 'DEPLOYED',
    tags: [{ tagId: 'source' }, { tagId: 'destination' }],
    approvals: [{ status: 'APPROVED', environments: [{ tagId: 'destination' }] }],
    sections: [{ fields: Object.entries(fields).map(([key, value]) => ({ key, value })) }],
  }
  const source = {
    id: 'test',
    appId: 'okta-identity',
    status: 'SUCCEEDED',
    canvas: cfg,
    environmentId: 'source',
  }
  const db = {
    tag: { findFirst: async () => ({ id: 'destination' }) },
    component: {
      findMany: async ({ where }) => {
        const env = where.tags.some.tagId
        return [
          { id: env, hostname: envs[env].host, credentialId: env, toolId: 'test', tags: [{ tagId: env }] },
        ]
      },
    },
    credential: {
      findFirst: async ({ where }) => ({
        endpoint: 'https://' + envs[where.id].host,
        apiToken: envs[where.id].token,
      }),
    },
    configurationCanvas: { findMany: async () => [cfg, ...parents] },
    configurationCanvasHistory: { findFirst: async () => ({ version: 1 }) },
    deployment: {
      findFirst: async () => source,
      findMany: async ({ where: { environmentId: env } }) =>
        parents.map((p) => ({
          canvasId: p.id,
          id: 'dep' + p.id,
          status: 'SUCCEEDED',
          rollbackData: { previousState: [{ id: envs[env].ids[p.key] }] },
        })),
    },
  }
  const handler = app.handlers[type]
  let active
  const original = globalThis.fetch
  globalThis.fetch = async (input, init = {}) => {
    const u = new URL(input),
      t = active === 'review' ? Object.values(envs).find((x) => x.host === u.hostname) : envs[active]
    if (active === 'review') assert.equal(u.pathname, '/api/v1/org')
    assert.equal(u.origin, 'https://' + t.host)
    assert.equal(init.headers.Authorization, 'SSWS ' + t.token)
    assert.ok(u.pathname.startsWith('/api/v1/'))
    const path = u.pathname.slice(7),
      m = init.method || 'GET'
    t.calls.push([m, path])
    return t.handle(path, m, JSON.parse(init.body || '{}'), u.searchParams)
  }
  const deploy = async (env) => {
    active = env
    const t = envs[env],
      opts = {
        hostname: t.host,
        credential: app.credential({ apiToken: t.token }),
        configTypeId: type,
        sections: [{ name: type, fields }],
      }
    const snapshot = await platform.resolveReferences(db, 'qa', env, app.makeCanvas(opts.sections, type))
    for (const p of parents) {
      if (!json(fields).includes('canvas:'+p.id)) continue
      assert.ok(json(snapshot.sections).includes(t.ids[p.key]),'missing destination reference')
      assert.ok(!json(snapshot.sections).includes(envs[env==='source'?'destination':'source'].ids[p.key]),'foreign reference')
    }
    opts.sections = snapshot.sections
    const component = { ...app.FIXTURE_COMPONENT, id: env, hostname: t.host }
    const ctx = { ...app.deployContext(opts), component, environment: { id: env, name: env } }
    const valid = await handler.validate(ctx)
    assert.ok(valid.valid, 'validation ' + json(valid.errors))
    const result = await handler.deploy(ctx)
    assert.ok(result.success, result.message)
    assert.ok(result.rollbackData, 'missing undo')
    assert.notDeepEqual(t.store, t.initial, 'no state change')
    const health = await handler.healthCheck({ ...ctx, currentRollbackData: result.rollbackData })
    assert.ok(health.healthy, json(health.checks.filter((c) => !c.passed)))
    const journal = platform.appendStep(null, env, result.rollbackData, t.host)
    assert.throws(() => platform.rollbackPlan(journal, [{ ...component, hostname: 'other.okta.com' }], false))
    return async () => {
      active = env
      const [step] = platform.rollbackPlan(JSON.parse(json(journal)), [component], false)
      const undone = await handler.rollback({
        ...app.rollbackContext(step.payload, opts),
        component: step.component,
        environment: ctx.environment,
      })
      assert.ok(undone.success, undone.message)
      assert.deepEqual(t.store, t.initial)
    }
  }
  try {
    const undoSource = await deploy('source')
    const saved = structuredClone(envs.source.store)
    active = 'review'
    const approvals=cfg.approvals
    cfg.approvals=[]
    await assert.rejects(platform.reviewPromotion(db,'qa',source.id,'destination',async row=>row),/approval/)
    assert.equal(envs.destination.calls.length,0)
    cfg.approvals=approvals
    const review = await platform.reviewPromotion(db, 'qa', source.id, 'destination', async (row) => row)
    assert.equal(review.version, 1)
    assert.deepEqual(envs.destination.calls,[['GET','/org']])
    assert.deepEqual(envs.destination.store,envs.destination.initial)
    const undoDest = await deploy('destination')
    assert.deepEqual(envs.source.store, saved)
    await undoDest()
    assert.deepEqual(envs.source.store, saved)
    await undoSource()
    assert.deepEqual(envs.destination.store, envs.destination.initial)
    return envs.source.calls.length + envs.destination.calls.length
  } catch (err) {
    throw Error(active + ' ' + err.message.slice(0, 310) + ' ' + json(envs[active]?.calls.slice(-3)))
  } finally {
    globalThis.fetch = original
  }
}
const dirs = process.argv.slice(2)
assert.ok(dirs.length, 'Pass the path to one or both Veltrix repositories')
for (const dir of dirs) {
  const root = resolve(dir, 'server/src/core/pipeline-engine')
  const platform = await bundle(
    "export * from './deployment-plan';export * from './relationships';export * from './rollback-journal'",
    root,
  )
  let count = 0
  for (const [type, fields] of Object.entries(types)) {
    try {
      const calls = await exercise(platform, type, fieldsOf(fields))
      console.log('PASS', type, calls)
      count++
    } catch (err) {
      console.error('FAIL', type, err.message)
      process.exitCode = 1
    }
  }
  console.log('Simulated', dir, count, 'of', Object.keys(types).length)
}
