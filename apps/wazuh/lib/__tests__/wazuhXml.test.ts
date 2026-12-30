import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rawSnapshot, accepted, comparable } from '../wazuhXml'

const result = (body: unknown, status = 200) => ({
  body: typeof body === 'string' ? body : JSON.stringify(body),
  status,
  ok: status === 200,
})
const missing = (code: number) =>
  result({
    error: 1,
    data: {
      total_affected_items: 0,
      total_failed_items: 1,
      failed_items: [{ error: { code } }],
    },
  })

test('distinguishes explicit Wazuh misses from an unreadable baseline', () => {
  assert.equal(rawSnapshot('rules', missing(1415)), null)
  assert.equal(rawSnapshot('decoders', missing(1503)), null)
  assert.equal(rawSnapshot('groups', result({ error: 1710 }, 404)), null)
  assert.throws(() => rawSnapshot('manager', missing(1415)))
  assert.throws(() => rawSnapshot('rules', missing(1503)))
  assert.throws(() => rawSnapshot('groups', result({}, 404)))
  assert.throws(() => rawSnapshot('manager', result('<html>login</html>')))
  assert.throws(() => rawSnapshot('manager', result('<ossec_config>')))
  assert.throws(() => rawSnapshot('rules', result({ error: 0 })))
})

test('write and status checks reject HTTP and per-resource failures', () => {
  for (const status of [401, 403, 429, 503]) assert.throws(() => accepted(result({ error: 0 }, status)))
  assert.throws(() => accepted(result({ error: 0, data: { total_failed_items: 1 } })))
  assert.throws(() => accepted(missing(1415)))
  assert.throws(() => accepted(result('')))
  assert.doesNotThrow(() => accepted(result({ error: 0, message: 'Group created' })))
})

test('retain raw backups and compare formatted XML without discarding significant spaces', () => {
  const body = '<!-- example -->\n<group>\n  <match>a  b</match>\n</group>\n'
  assert.equal(rawSnapshot('rules', result(body)), body)
  assert.equal(comparable(body), '<group><match>a  b</match></group>')
  assert.notEqual(comparable(body), comparable(body.replace('a  b', 'a b')))
})
