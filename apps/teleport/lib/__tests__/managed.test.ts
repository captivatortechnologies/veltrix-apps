import test from 'node:test'
import assert from 'node:assert/strict'
import { resourceMatches } from '../managed'

test('compare managed role grants and ignore default options returned by Teleport', () => {
  const role = (allow: object, extra = {}) => JSON.stringify({
    kind: 'role', version: 'v7', metadata: { name: 'reader' }, spec: { allow, ...extra },
  })
  const original = role({ logins: ['reader'] })
  assert.ok(resourceMatches(original, role({ logins: ['reader'] }, { options: { max_session_ttl: '1h' } })))
  assert.ok(!resourceMatches(original, role({ logins: ['reader', 'admin'] })))
  assert.ok(!resourceMatches(original, role({ logins: ['reader'], db_users: ['root'] })))
  assert.throws(() => resourceMatches(original, '{}'), /Missing Teleport/)
})
