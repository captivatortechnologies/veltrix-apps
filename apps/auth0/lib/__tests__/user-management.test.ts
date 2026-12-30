import test from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, DriftContext, RollbackContext } from '@veltrixsecops/app-sdk'
import { userHandlers } from '../userManagement'
import deploy from '../../config-types/branding/deploy'
import rollback from '../../config-types/branding/rollback'
import drift from '../../config-types/branding/driftDetect'
import validate from '../../config-types/branding/validate'

const ctx = (fields: Record<string, unknown>) =>
  ({
    component: { hostname: 'qa.example.invalid' },
    credential: { username: 'local', apiToken: 'fixture' },
    canvas: { items: [{ fields }] },
  }) as unknown as DeployContext & DriftContext & RollbackContext
const user_id = 'auth0|test-74'
const role_id = 'rol_123456789',
  organization_id = 'org_12345678'
const group_id = 'grp_0123456789012345'
const actor = { user_id, state: 'present', role_id, organization_id }
function mock(t: import('node:test').TestContext, respond: (path: string, method: string, body: any) => unknown) {
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const u = new URL(url)
    assert.equal(u.host, 'qa.example.invalid')
    if (u.pathname === '/oauth/token') return Response.json({ access_token: 'offline' })
    const result = respond(
      u.pathname.slice(8) + u.search,
      init.method || 'GET',
      init.body ? JSON.parse(String(init.body)) : undefined,
    )
    return result instanceof Response ? result : Response.json(result)
  })
}
test('tenant settings never touched for an incomplete organization target', async () => {
  for (const fields of [
    { branding_scope: 'organization' },
    { organization_id },
    { branding_scope: 'other' },
    { branding_scope: 'organization', organization_id, colors_primary: '#123456' },
  ]) {
    assert.equal((await validate(ctx(fields))).valid, false)
  }
})
test('organization rollback preserves logo and verifies both colors', async (t) => {
  let colors = { primary: '#006644', page_background: '#123456' }
  const previous = { ...colors }
  const context = ctx({
    branding_scope: 'organization',
    organization_id,
    colors_primary: '#887766',
    colors_page_background: '#ffffff',
  })
  mock(t, (path, method, body) => {
    assert.equal(path, 'organizations/' + organization_id)
    if (method === 'PATCH') {
      assert.deepEqual(Object.keys(body), ['branding'])
      assert.equal(body.branding.logo_url, 'unchanged')
      colors = body.branding.colors
    }
    return { id: organization_id, branding: { colors, logo_url: 'unchanged' } }
  })
  const applied = await deploy(context)
  assert(applied.success)
  assert.equal((await drift(context)).hasDrift, false)
  colors.primary = '#456789'
  assert((await drift(context)).hasDrift)
  context.rollbackData = { ...(applied.rollbackData as object), organizationId: 'org_6543210' }
  assert(!(await rollback(context)).success)
  context.rollbackData = applied.rollbackData
  assert((await rollback(context)).success)
  assert.deepEqual(colors, previous)
})
test('user update and rollback change only reviewed keys', async (t) => {
  const h = userHandlers('users')
  const c = ctx({
    operation: 'update',
    user_id,
    name: 'Tester',
    access: 'block',
    metadata_key: 'team',
    metadata_value: 'QA',
  })
  let user = { user_id, name: 'Original', blocked: false, user_metadata: { team: 'Sales', retained: 'OK' } }
  mock(t, (path, method, b) => {
    assert.equal(path, 'users/auth0%7Ctest-74')
    if (method === 'PATCH') user = { ...user, ...b, user_metadata: { ...user.user_metadata, ...b.user_metadata } }
    return user
  })
  const result = await h.deploy(c)
  assert(result.success)
  assert((await h.healthCheck(c)).healthy)
  user.user_metadata.retained = 'Later'
  user.name = 'Drift'
  assert((await h.driftDetect(c)).hasDrift)
  c.rollbackData = result.rollbackData
  assert((await h.rollback(c)).success)
  assert.deepEqual(user, {
    user_id,
    name: 'Original',
    blocked: false,
    user_metadata: { team: 'Sales', retained: 'Later' },
  })
})
test('new users are blocked, credentials stay out of receipts and active users cannot be removed', async (t) => {
  const h = userHandlers('users')
  const c = ctx({ user_id, operation: 'create', email: 'synthetic@example.invalid', connection: 'db' })
  let u: any,
    deleted = false
  mock(t, (path, method, b) => {
    if (method === 'POST') {
      u = { ...b, user_id, identities: [{ connection: 'db' }] }
      return u
    }
    if (method === 'DELETE') deleted = true
    return path.includes('?') ? [] : u
  })
  const result = await h.deploy(c)
  assert(result.success)
  assert.equal(u.verify_email, false)
  assert.equal(u.blocked, true)
  assert(u.password && !JSON.stringify(result).includes(u.password))
  c.rollbackData = result.rollbackData
  u.logins_count = 1
  assert(!(await h.rollback(c)).success)
  assert(!deleted)
  u.logins_count = 0
  assert((await h.rollback(c)).success)
  assert(deleted)
})
for (const type of [
  'user-roles',
  'organization-members',
  'organization-member-roles',
  'user-permissions',
  'enterprise-groups',
] as const) {
  test(type + ' exact link rollback, drift and unrelated assignments', async (t) => {
    const perm = { resource_server_identifier: 'urn:orders', permission_name: 'read:orders' }
    const h = userHandlers(type)
    const c = ctx({
      ...actor,
      group_id,
      scope: 'organization',
      api_identifier: 'urn:orders',
      permission_name: 'read:orders',
    })
    let present = false,
      methodLog: string[] = []
    mock(t, (path, method, body) => {
      if (type === 'enterprise-groups')
        assert(path.startsWith('organizations/' + organization_id + '/groups/' + group_id + '/roles'))
      if (type === 'organization-members' && path.includes('/roles')) return []
      if (method !== 'GET') {
        methodLog.push(method)
        assert.deepEqual(
          body,
          type === 'user-permissions'
            ? { permissions: [perm] }
            : type === 'organization-members'
              ? { members: [user_id] }
              : { roles: [role_id] },
        )
        present = method === 'POST'
        return {}
      }
      if (type === 'enterprise-groups' && !path.includes('from=')) return { roles: [], next: 'abc' }
      if (type === 'user-permissions')
        return [{ ...perm, sources: [{ source_type: 'ROLE' }, ...(present ? [{ source_type: 'DIRECT' }] : [])] }]
      const data = [{ id: 'other', user_id: 'other' }, ...(present ? [{ id: role_id, user_id }] : [])]
      return type === 'enterprise-groups' ? { roles: data } : data
    })
    const d = await h.deploy(c)
    assert(d.success)
    assert(present)
    assert((await h.healthCheck(c)).healthy)
    present = false
    assert((await h.driftDetect(c)).hasDrift)
    present = true
    c.rollbackData = d.rollbackData
    assert((await h.rollback(c)).success)
    assert.deepEqual(methodLog, ['POST', 'DELETE'])
    present = true
    c.rollbackData = (await h.deploy(c)).rollbackData
    assert((await h.rollback(c)).success)
    assert.deepEqual(methodLog, ['POST', 'DELETE'])
  })
}
test('failed reads and unknown permission sources never authorize writes', async (t) => {
  const h = userHandlers('user-permissions'),
    c = ctx({ ...actor, api_identifier: 'api', permission_name: 'read' })
  let count = 0
  mock(t, (_, method) => {
    if (method !== 'GET') count++
    return [{ resource_server_identifier: 'api', permission_name: 'read', sources: [] }]
  })
  assert(!(await h.deploy(c)).success)
  assert.equal((await h.driftDetect(c)).checked, false)
  assert.equal(count, 0)
})
test('refuse removing an organization member with role assignments', async (t) => {
  const h = userHandlers('organization-members')
  const c = ctx({ ...actor, state: 'absent' })
  let writes = 0
  mock(t, (path, method) => {
    if (method !== 'GET') writes++
    return path.includes('/roles') ? [{ id: role_id }] : [{ user_id }]
  })
  assert(!(await h.deploy(c)).success)
  assert.equal(writes, 0)
})

test('reject a mixed organization and tenant change before requesting a token', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; throw Error('Unexpected request.') })
  const c = ctx({ branding_scope: 'organization', organization_id, colors_primary: '#123456',
    colors_page_background: '#ffffff', universal_login_body: '<html></html>' })
  assert.equal((await validate(c)).valid, false)
  assert.equal(calls, 0)
})
test('new accounts require explicit creation and cannot be created active or with a saved password', async () => {
  const h = userHandlers('users')
  const draft = { user_id, operation: 'create', connection: 'isolated', email: 'tester@example.invalid' }
  for (const bad of [{ access: 'unblock' }, { password: 'fixture' }, { connection: '' }, { operation: '' }]) {
    assert.equal((await h.validate(ctx({ ...draft, ...bad }))).valid, false)
  }
})
test('a group role cannot fall back to tenant scope when an organization ID is missing', async () => {
  const h = userHandlers('enterprise-groups')
  const item = { group_id, role_id, state: 'present' }
  for (const bad of [{ scope: 'organization' }, { scope: 'tenant', organization_id }, { scope: '' }]) {
    assert.equal((await h.validate(ctx({ ...item, ...bad }))).valid, false)
  }
})
