import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directoryParams, projectUser, tenantDomain } from '../../server/directory'

test('directory accepts only tenant HTTPS domains', () => {
  assert.equal(tenantDomain('https://demo.us.auth0.com/'), 'demo.us.auth0.com')
  for (const url of ['http://demo.auth0.com', 'demo.auth0.com.example.com', 'demo.auth0.com/x', 'a@demo.auth0.com', '127.0.0.1'])
    assert.equal(tenantDomain(url), undefined)
})

test('directory reads are bounded and omit metadata from both request and response', () => {
  const q = directoryParams(1, 'sample" OR *')
  assert.equal(q.get('per_page'), '25')
  assert.equal(q.get('page'), '1')
  assert.ok(q.get('q')?.startsWith('name:' + JSON.stringify('sample" OR *')))
  assert.ok(!q.get('fields')?.includes('metadata'))
  const user = projectUser({ user_id: 'auth0|abc', blocked: true, app_metadata: { secret: 'private' }, identities: ['private'] })
  assert.equal(user.blocked, true)
  assert.ok(!JSON.stringify(user).includes('private'))
  assert.throws(() => projectUser({}))
})
