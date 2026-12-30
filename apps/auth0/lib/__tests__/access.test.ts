import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readAccess, projectAccess } from '../../server/access'

const reply = (data: unknown, status = 200) => ({ ok: status === 200, status, body: JSON.stringify(data) })
const org = 'test.us.auth0.com'

test('follows escaped checkpoints and returns only allowlisted enterprise group data', async () => {
  const pages: string[] = []
  const data = await readAccess('groups', 'auth0|test', undefined, org, 'fake', async url => {
    pages.push(url)
    return pages.length === 1 ? reply({ groups: [{ id: 'grp1', name: 'Ops', connection_id: 'con_1', external_id: 'hidden' }], next: 'a/b+=' }) :
      reply({ groups: [{ id: 'grp2', name: 'Finance' }] })
  })
  assert.equal(pages[1], 'https://' + org + '/api/v2/users/auth0%7Ctest/groups?take=50&from=a%2Fb%2B%3D')
  assert.deepEqual(data.rows, [{ id: 'grp1', name: 'Ops', detail: 'con_1' }, { id: 'grp2', name: 'Finance', detail: '' }])
  assert.equal(data.truncated, false)
})

test('does not turn unsupported groups or broken responses into empty memberships', async () => {
  for (const status of [403, 404, 429, 501]) {
    await assert.rejects(readAccess('groups', 'test', undefined, org, 'fake', async () => reply('private', status)), /Unavailable|rate limit/)
  }
  await assert.rejects(readAccess('groups', 'test', undefined, org, 'fake', async () => reply({})), /Invalid access/)
  await assert.rejects(readAccess('groups', 'test', undefined, org, 'fake', async () => reply({ groups: [], next: 'repeat' })), /cursor/)
})

test('effective permissions retain the source without forwarding metadata', async () => {
  const data = await readAccess('permissions', 'test', undefined, org, 'fake', async url => {
    assert.match(url, /effective-permissions/); assert.equal(new URL(url).searchParams.get('resource_server_identifier'), 'api')
    return reply({ permissions: [{ permission_name: 'read:test', resource_server_identifier: 'api', sources: ['direct', 'group', 'role'], private: true }] })
  }, 'api')
  assert.deepEqual(data.rows[0], { id: '["api","read:test"]', name: 'read:test', api: 'api', detail: 'api', sources: ['direct', 'group', 'role'] })
  assert.equal(data.fallback, false)
})

test('older tenants show partial coverage explicitly when only direct roles are available', async () => {
  const data = await readAccess('roles', 'auth0|user', undefined, org, 'fake', async url => url.includes('effective-roles')
    ? reply({}, 403) : reply([{ id: 'rol_1', name: 'test' }]))
  assert.equal(data.fallback, true)
  assert.equal(data.rows[0].name, 'test')
})

test('separates organization membership and member roles and rejects unsafe path components', async () => {
  assert.deepEqual(projectAccess('organizations', { id: 'org_1', name: 'test', display_name: 'Test', metadata: 'hidden' }),
    { id: 'org_1', name: 'Test', detail: 'test' })
  await readAccess('memberRoles', 'auth0|abc', 'org_1', org, 'fake', async url => {
    assert.equal(url, 'https://' + org + '/api/v2/organizations/org_1/members/auth0%7Cabc/roles?per_page=50&page=0')
    return reply([])
  })
  for (const [user, id] of [['..', 'org_ok'], ['user', '../bad']])
    await assert.rejects(readAccess('memberRoles', user, id, org, 'fake', async () => reply([])), /valid user/)
})

test('unfiltered permissions use the cross-API endpoint, which accepts no audience', async () => {
  const data = await readAccess('permissions', 'test', undefined, org, 'fake', async url => {
    assert.equal(url, 'https://' + org + '/api/v2/users/test/permissions?per_page=50&page=0')
    return reply([{ resource_server_identifier: 'test-api', permission_name: 'read', sources: [{source_type: 'DIRECT'}] }])
  })
  assert.deepEqual(data.rows[0].sources, ['direct'])
})
