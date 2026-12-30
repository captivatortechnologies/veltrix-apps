// Explicit opt-in. Only run against an Okta Integrator Free Plan sandbox.
import { isDeepStrictEqual } from 'node:util'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { build } from 'esbuild'

const org = process.env.OKTA_TEST_ORG
assert.match(org, /^https:\/\/integrator-\d+\.okta\.com$/)
assert.ok(process.argv[2] === '--disposable' && process.env.OKTA_WRITE_REPORT)
const hostname = new URL(org).hostname
const token = readFileSync(process.env.OKTA_TEST_TOKEN_FILE, 'utf8').trim()
assert.ok(/^[a-zA-Z0-9_-]{20,200}$/.test(token), 'Invalid token file format')
const dir = resolve('apps/okta-identity/config-types')
let tmp
const req = createRequire(import.meta.url)
const original = globalThis.fetch
const base = org + '/api/v1'
const results = []
const prefix = 'vx' + randomUUID().replaceAll('-', '').slice(0, 12)
const save = () =>
  writeFileSync(
    process.env.OKTA_WRITE_REPORT,
    JSON.stringify({ recorded: new Date(), prefix, results }, null, 2),
  )
let stopped = false
async function api(path, method = 'GET') {
  const res = await original(base + path, {
    method,
    headers: { Authorization: 'SSWS ' + token, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  if ([401, 429].includes(res.status)) stopped = true
  const body = await res.json().catch(() => null)
  return { status: res.status, body }
}

async function probe(id, collection, fields, children, existingPath, mapping) {
  if (stopped) return
  const row = {
    id,
    valid: false,
    writes: [],
    read: false,
    health: false,
    clean: false,
    rolledBack: false,
    removed: false,
  }
  results.push(row)
  const canvas = { canvasId: prefix + '-' + id, version: 1, sections: [{ id: 'one', name: prefix, fields }] }
  const ctx = {
    component: { hostname, id: 'qa', type: ['okta-org'] },
    credential: { apiToken: token },
    canvas,
    deployedConfig: canvas,
    platform: { getLatestDeployment: async () => null },
    settings: {},
  }
  const run = (h, extra = {}) => req(join(tmp, id, h + '.js')).default({ ...ctx, ...extra })
  let target,
    created,
    phase = 'validate',
    data
  const check = async () => {
    const r = await api(target)
    if (mapping) {
      if (r.status !== 200) return 500
      if (isDeepStrictEqual(r.body.properties, mapping.before)) return 404
      return isDeepStrictEqual(r.body.properties, mapping.after) ? 200 : 409
    }
    if (id === 'profile-schemas' && r.status === 200)
      return r.body?.definitions?.custom?.properties?.[prefix] ? 200 : 404
    if (id === 'users' && r.status === 200 && r.body?.status === 'DEPROVISIONED') return 410
    return r.status
  }
  async function until(expected) {
    for (let i = 0; i < 8; i++) {
      if ((await check()) === expected) return true
      await wait(750)
    }
    return false
  }
  const guard = (globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url)
    assert.ok(u.origin === org && u.pathname.startsWith('/api/v1/'))
    const path = u.pathname.slice(7)
    const method = opts.method || 'GET'
    const write = method !== 'GET'
    const initial =
      phase === 'deploy' &&
      !created &&
      path === collection &&
      method === (id === 'app-group-assignments' ? 'PUT' : 'POST')
    if (write) {
      if (initial) {
        if (id === 'users') assert.equal(u.searchParams.get('activate'), 'false')
        if (id === 'apps') assert.equal(u.searchParams.get('activate'), 'true')
      } else if (
        !target ||
        !['deploy', 'rollback'].includes(phase) ||
        !(
          path === target ||
          path.startsWith(target + '/lifecycle/') ||
          path.startsWith(target + '/permissions/')
        )
      ) {
        throw Error('outside test scope')
      }
    }
    const res = await original(url, { ...opts, redirect: 'error' })
    if ([401, 429].includes(res.status)) stopped = true
    if (write) {
      const json = await res
        .clone()
        .json()
        .catch(() => null)
      if (!res.ok) console.log(id, res.status, json?.errorCode)
      row.writes.push({ method, status: res.status, ...(res.ok ? {} : { error: json?.errorCode }) })
      if (initial && res.ok) {
        created = true
        const key = json?.id
        if (!existingPath && !/^[a-zA-Z0-9_-]+$/.test(key || '')) throw Error('unidentified object')
        target = existingPath || collection + '/' + key
      }
    }
    if (!res.ok) row.lastHTTP = res.status
    return res
  })
  try {
    if (existingPath) {
      target = existingPath
      if ((await check()) !== 404) throw Error('preexisting')
      target = undefined
    }
    const v = await run('validate')
    if (!v.valid) {
      row.validation = v.errors?.map((e) => e.code)
      return
    }
    row.valid = true
    phase = 'deploy'
    const d = await run('deploy')
    data = d.rollbackData
    row.deploy = d.success
    if (!created || !target || !d.success) return
    phase = 'check'
    row.read = await until(200)
    if (!row.read) return
    row.health = (await run('healthCheck')).healthy
    const drift = await run('driftDetect')
    row.clean = drift.checked !== false && !drift.hasDrift

    if (!row.clean) row.diff = drift.diffs.map((d) => d.field.split('.').pop().slice(-40))
    globalThis.fetch = original
    if (children) await children(target.split('/').pop())
  } catch (e) {
    row.failure = phase
  } finally {
    globalThis.fetch = original
    if (created && target) {
      try {
        phase = 'rollback'
        // An empty test group may be removed only after its dependent resources.
        if (id === 'groups') {
          for (const sub of ['users', 'apps']) {
            const r = await api(target + '/' + sub)
            assert.ok(r.status === 200 && Array.isArray(r.body) && !r.body.length)
          }
        }
        if (data) {
          // Restore the per-object write guard even after a nested test.
          globalThis.fetch = guard
          try {
            row.rolledBack = (await run('rollback', { rollbackData: data })).success
          } finally {
            globalThis.fetch = original
          }
        }
        if (id === 'users' && (await until(410))) {
          row.deactivated = true
          assert.ok([200, 202, 204].includes((await api(target, 'DELETE')).status))
        }
        row.removed = await until(404)
        if (!row.removed && !mapping && !['profile-schemas', 'users'].includes(id)) {
          row.cleanup = (await api(target, 'DELETE')).status
          row.removed = await until(404)
        }
      } catch {
        row.cleanupError = true
      }
      if (!row.removed) stopped = true
    }
    if (created && !target) {
      stopped = true
      row.cleanupError = true
    }
    save()
    console.log(id, JSON.stringify(row))
    await wait(220)
  }
}
const name = prefix,
  description = 'Disposable Veltrix check ' + prefix,
  status = 'INACTIVE'
// Explicitly separate from disposable tests. Only replay the current writable
// values on this Integrator org. Reject unrecognized fields or concurrent edits.
async function sameValue(id, paths, fieldsFrom) {
  const row = { id, mode: 'same-value', writes: [] }
  results.push(row)
  const read = async (path) => {
    const { status, body } = await api(path)
    assert.ok(status === 200 && body)
    if (path === '/threats/configuration') {
      const { created, lastUpdated, _links, ...settings } = body
      assert.equal(typeof settings.action, 'string')
      settings.excludeZones ??= []
      return settings
    }
    if (path.endsWith('/per-client')) body.useCaseModeOverrides ??= {}
    return body
  }
  const initial = await Promise.all(paths.map(read))
  const fields = fieldsFrom(...initial)
  const canvas = { canvasId: prefix + '-' + id, version: 1, sections: [{ id: 'one', name: prefix, fields }] }
  const ctx = {
    component: { hostname, id: 'qa', type: ['okta-org'] },
    credential: { apiToken: token },
    canvas,
    deployedConfig: canvas,
    platform: { getLatestDeployment: async () => null },
    settings: {},
  }
  const run = (h, extra = {}) => req(join(tmp, id, h + '.js')).default({ ...ctx, ...extra })
  let phase = 'validate'
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url)
    assert.ok(u.origin === org && u.pathname.startsWith('/api/v1/'))
    const path = u.pathname.slice(7)
    const method = opts.method || 'GET'
    if (method === 'GET') return original(url, { ...opts, redirect: 'error' })
    const pos = paths.indexOf(path)
    assert.ok(!stopped && pos >= 0 && !u.search && ['deploy', 'rollback'].includes(phase))
    assert.equal(method, id === 'threat-insight' ? 'POST' : 'PUT')
    const current = await read(path)
    const proposed = JSON.parse(opts.body)
    if (path.endsWith('/per-client')) proposed.useCaseModeOverrides ??= {}
    if (!isDeepStrictEqual(initial[pos], current) || !isDeepStrictEqual(current, proposed))
      throw Error('Not an unchanged replay')
    const res = await original(url, { ...opts, redirect: 'error' })
    row.writes.push({ phase, method, status: res.status })
    return res
  }
  try {
    row.valid = (await run('validate')).valid
    if (!row.valid) return
    phase = 'deploy'
    const deployed = await run('deploy')
    row.deploy = deployed.success
    row.read = isDeepStrictEqual(initial, await Promise.all(paths.map(read)))
    row.health = (await run('healthCheck')).healthy
    const drift = await run('driftDetect')
    row.clean = drift.checked !== false && !drift.hasDrift
    if (deployed.success && row.read) {
      phase = 'rollback'
      row.rolledBack = (await run('rollback', { rollbackData: deployed.rollbackData })).success
    }
  } catch {
    row.failure = phase
  } finally {
    globalThis.fetch = original
    row.unchanged = isDeepStrictEqual(initial, await Promise.all(paths.map(read)))
    save()
    console.log(JSON.stringify(row))
    assert.ok(row.unchanged)
  }
}
const types = [
  'rate-limit-settings',
  'threat-insight',
  'profile-mappings',
  'event-hooks',
  'inline-hooks',
  'authorization-servers',
  'auth-server-scopes',
  'auth-server-claims',
  'auth-server-policies',
  'device-assurance-policies',
  'network-zones',
  'trusted-origins',
  'behavior-rules',
  'user-types',
  'profile-schemas',
  'linked-objects',
  'brands',
  'sms-templates',
  'groups',
  'apps',
  'app-group-assignments',
  'group-rules',
  'policies',
  'resource-sets',
  'custom-admin-roles',
  'resource-set-bindings',
  'users',
]
const selected = process.argv.slice(3)
const roots = [
  'authorization-servers',
  'profile-mappings',
  'device-assurance-policies',
  'network-zones',
  'trusted-origins',
  'behavior-rules',
  'user-types',
  'linked-objects',
  'brands',
  'sms-templates',
  'event-hooks',
  'inline-hooks',
  'groups',
  'users',
  'threat-insight',
  'rate-limit-settings',
]
assert.ok(
  selected.length && selected.every((id) => roots.includes(id)),
  'Select one or more test suites: ' + roots.join(', '),
)
const choose = (id) => selected.includes(id)
tmp = mkdtempSync(join(tmpdir(), 'vx-write-'))
try {
  const r = await api('/org')
  assert.ok(r.status === 200 && r.body?.subdomain === hostname.split('.')[0])
  const orgId = r.body.id
  await build({
    entryPoints: types.flatMap((id) =>
      ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback'].map((k) => join(dir, id, k + '.ts')),
    ),
    outbase: dir,
    outdir: tmp,
    platform: 'node',
    bundle: true,
  })
  if (selected.includes('threat-insight'))
    await sameValue('threat-insight', ['/threats/configuration'], (d) => d)
  if (selected.includes('rate-limit-settings'))
    await sameValue(
      'rate-limit-settings',
      ['admin-notifications', 'per-client', 'warning-threshold'].map((k) => '/rate-limit-settings/' + k),
      (a, p, w) => ({
        adminNotificationsEnabled: a.notificationsEnabled,
        perClientDefaultMode: p.defaultMode,
        warningThresholdPercent: w.warningThreshold,
      }),
    )
  if (choose('profile-mappings')) {
    // Use an unassigned, inactive application. Never edit mappings on an existing app.
    const response = await original(base + '/apps?activate=false', {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'SSWS ' + token,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name: 'oidc_client',
        label: name,
        signOnMode: 'OPENID_CONNECT',
        credentials: { oauthClient: { token_endpoint_auth_method: 'none' } },
        settings: {
          oauthClient: {
            application_type: 'native',
            grant_types: ['authorization_code'],
            redirect_uris: ['http://localhost:65533/' + prefix],
            response_types: ['code'],
            consent_method: 'REQUIRED',
          },
        },
      }),
    })
    assert.ok(response.ok)
    const app = await response.json()
    assert.match(app.id, /^0oa[\w-]+$/)
    assert.equal(app.label, name)
    const path = '/apps/' + app.id
    try {
      assert.equal(app.status, 'INACTIVE')
      for (const sub of ['users', 'groups']) assert.deepEqual((await api(path + '/' + sub)).body, [])
      const list = await api('/mappings?targetId=' + app.id)
      assert.equal(list.body?.length, 1)
      const id = list.body[0].id
      assert.match(id, /^[\w-]+$/)
      const mapping = '/mappings/' + id
      const before = (await api(mapping)).body
      assert.equal(before.target.id, app.id)
      assert.ok(before.properties.nickname?.expression)
      const nickname = { expression: '"' + prefix + '"', pushStatus: 'PUSH' }
      await probe(
        'profile-mappings',
        mapping,
        { sourceId: before.source.id, targetId: app.id, propertiesJson: JSON.stringify({ nickname }) },
        null,
        mapping,
        { before: before.properties, after: { ...before.properties, nickname } },
      )
    } finally {
      const current = await api(path)
      assert.equal(current.body?.label, name)
      if (current.body.status === 'ACTIVE')
        assert.ok([200, 204].includes((await api(path + '/lifecycle/deactivate', 'POST')).status))
      assert.equal((await api(path, 'DELETE')).status, 204)
      assert.equal((await api(path)).status, 404)
      if (results.at(-1)?.id === 'profile-mappings') {
        results.at(-1).parentRemoved = true
        save()
      }
    }
  }
  if (choose('authorization-servers'))
    await probe(
      'authorization-servers',
      '/authorizationServers',
      { name, description, audiences: ['api://' + name], status },
      async (authServerId) => {
        const path = '/authorizationServers/' + authServerId
        await probe('auth-server-scopes', path + '/scopes', {
          authServerId,
          name,
          displayName: name,
          description,
          consent: 'REQUIRED',
          default: false,
          metadataPublish: 'NO_CLIENTS',
          optional: false,
        })
        await probe('auth-server-claims', path + '/claims', {
          authServerId,
          name,
          claimType: 'RESOURCE',
          valueType: 'EXPRESSION',
          value: '"qa"',
          alwaysIncludeInToken: false,
          status: 'ACTIVE',
        })
        await probe('auth-server-policies', path + '/policies', {
          authServerId,
          name,
          description,
          status,
          clientInclude: ['ALL_CLIENTS'],
        })
      },
    )
  if (choose('device-assurance-policies'))
    await probe('device-assurance-policies', '/device-assurances', {
      name,
      platform: 'MACOS',
      configJson: '{"osVersion":{"minimum":"12.0.0"}}',
    })
  if (choose('network-zones'))
    await probe('network-zones', '/zones', {
      name,
      type: 'IP',
      status,
      configJson: '{"gateways":[{"type":"CIDR","value":"203.0.113.0/24"}]}',
    })
  if (choose('trusted-origins'))
    await probe('trusted-origins', '/trustedOrigins', {
      name,
      origin: 'https://' + name + '.invalid',
      scopes: ['CORS'],
      status,
    })
  if (choose('behavior-rules'))
    await probe('behavior-rules', '/behaviors', {
      name,
      type: 'VELOCITY',
      status,
      settingsJson: '{"velocityKph":805}',
    })
  if (choose('user-types'))
    await probe(
      'user-types',
      '/meta/types/user',
      { name, displayName: name, description },
      async (userTypeId) => {
        const u = await api('/meta/types/user/' + userTypeId)
        const schema = new URL(u.body._links.schema.href)
        assert.equal(schema.origin, org)
        const sid = schema.pathname.split('/').pop()
        assert.match(sid, /^osc[\w-]+$/)
        await probe(
          'profile-schemas',
          '/meta/schemas/user/' + sid,
          {
            schemaType: 'user',
            userTypeId,
            attributesJson: JSON.stringify({ [prefix]: { title: prefix, type: 'string', required: false } }),
          },
          null,
          '/meta/schemas/user/' + sid,
        )
      },
    )
  if (choose('linked-objects'))
    await probe(
      'linked-objects',
      '/meta/schemas/user/linkedObjects',
      {
        primaryName: name,
        primaryTitle: name,
        associatedName: name + 'links',
        associatedTitle: name + 'links',
      },
      null,
      '/meta/schemas/user/linkedObjects/' + name,
    )
  if (choose('brands')) await probe('brands', '/brands', { name })
  if (choose('sms-templates'))
    await probe('sms-templates', '/templates/sms', {
      name,
      type: 'SMS_VERIFY_CODE',
      template: 'Veltrix QA ${code} for ${org.name}',
    })
  const hook = {
    name,
    status,
    uri: org + '/veltrix-disposable/' + name,
    authHeaderKey: 'Authorization',
    authHeaderValue: randomUUID(),
  }
  if (choose('event-hooks'))
    await probe('event-hooks', '/eventHooks', { ...hook, eventItems: ['user.lifecycle.create'] })
  if (choose('inline-hooks'))
    await probe('inline-hooks', '/inlineHooks', {
      ...hook,
      type: 'com.okta.oauth2.tokens.transform',
      channelType: 'HTTP',
    })
  if (choose('groups'))
    await probe('groups', '/groups', { name, description, manageMembership: false }, async (groupId) => {
      await probe(
        'apps',
        '/apps',
        {
          label: name,
          name: 'bookmark',
          signOnMode: 'BOOKMARK',
          status: 'ACTIVE',
          settingsJson: JSON.stringify({
            app: { requestIntegration: false, url: 'https://' + name + '.invalid' },
          }),
        },
        async (appId) => {
          const path = '/apps/' + appId + '/groups/' + groupId
          await probe('app-group-assignments', path, { appId, groupId }, null, path)
        },
      )
      await probe('group-rules', '/groups/rules', {
        name,
        expression: 'user.login == "' + name + '@example.invalid"',
        groupIds: [groupId],
        status,
      })
      await probe('policies', '/policies', {
        type: 'OKTA_SIGN_ON',
        name,
        description,
        status,
        groupIncludeIds: [groupId],
      })
      await probe(
        'resource-sets',
        '/iam/resource-sets',
        { label: name, description, resources: [base + '/groups/' + groupId] },
        async (resourceSet) => {
          await probe(
            'custom-admin-roles',
            '/iam/roles',
            { label: name, description, permissions: ['okta.groups.read'] },
            async (role) => {
              const path = '/iam/resource-sets/' + resourceSet + '/bindings'
              const members = await api('/groups/' + groupId + '/users')
              assert.ok(members.status === 200 && members.body?.length === 0)
              await probe(
                'resource-set-bindings',
                path,
                { resourceSet, role, members: [base + '/groups/' + groupId] },
                null,
                path + '/' + role,
              )
            },
          )
        },
      )
    })
  if (choose('users')) {
    const domain = (await api('/users/me')).body.profile.email.split('@')[1]
    assert.match(domain, /^[a-z0-9.-]+$/i)
    const login = name + '@' + domain
    await probe('users', '/users', {
      login,
      email: login,
      firstName: 'Veltrix',
      lastName: name,
      displayName: 'Veltrix ' + name,
      status: 'STAGED',
      sendActivationEmail: false,
    })
  }
  if (
    !results.length ||
    selected.some((id) => !results.some((r) => r.id === id)) ||
    results.some(
      (row) => !row.read || !row.rolledBack || !(row.removed || row.unchanged) || !row.health || !row.clean,
    )
  )
    process.exitCode = 1
} finally {
  globalThis.fetch = original
  rmSync(tmp, { recursive: true, force: true })
}
