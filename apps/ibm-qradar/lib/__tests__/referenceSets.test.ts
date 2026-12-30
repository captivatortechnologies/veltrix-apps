import assert from 'node:assert/strict'
import test from 'node:test'
import { QRadarClient } from '../qradar'

const base = '/reference_data_collections/'
const row = { name: 'My set', entry_type: 'ALN', id: 47, number_of_entries: 2 }
const entry = (id: number, value: string) => ({ id, collection_id: 47, value })
function mock(...replies: unknown[]) {
  const client = new QRadarClient({
    cred: { baseUrl: 'https://vendor.invalid', token: 'fixture', version: '29.0' },
    timeoutMs: 1000,
  })
  const calls: Parameters<QRadarClient['request']>[] = []
  client.request = async (...args) => {
    calls.push(args)
    const body = replies.shift()
    if (typeof body === 'number') return { status: body, ok: false, body: '' }
    return { status: 200, ok: true, body: JSON.stringify(body) }
  }
  return { client, calls }
}

test('resolve set and entry IDs across pages before mutation', async () => {
  const { client, calls } = mock([row], [entry(32, 'a')], [entry(45, 'b')], {}, {})
  const res = await client.getSet(row.name)
  assert.deepEqual(JSON.parse(res.body).data, [{ value: 'a' }, { value: 'b' }])
  assert.equal(calls[0][1], base + 'sets?filter=name%3D%22My%20set%22')
  assert.equal(calls[2][2]?.range, 'items=1-1000')
  await client.deleteValue(row.name, 'a')
  await client.addValue(row.name, 'c')
  assert.deepEqual(calls[3], ['DELETE', base + 'set_entries/32'])
  assert.deepEqual(calls[4], ['POST', base + 'set_entries', { body: { collection_id: 47, value: 'c' } }])
})

test('never treat unsupported API, incomplete lists or ambiguous names as absence', async () => {
  for (const replies of [
    [404],
    [[row], []],
    [[row, row]],
    [[row], [entry(1, 'a')], [entry(1, 'b')]],
    [[row], 404],
  ]) {
    const { client } = mock(...replies)
    assert.equal((await client.getSet(row.name)).status, 502)
  }
  const { client, calls } = mock([], row)
  assert.equal((await client.getSet(row.name)).status, 404)
  await client.createSet(row.name, 'ALN')
  assert.equal(client.setId(row.name), 47)
  assert.deepEqual(calls[1], ['POST', base + 'sets', { body: { name: row.name, entry_type: 'ALN' } }])
})

test('refuse rollback for missing or stale receipt IDs', async () => {
  for (const id of [undefined, 11, 47]) {
    const { client, calls } = mock([{ ...row, number_of_entries: 0 }], {})
    assert.equal((await client.deleteSet(row.name, id)).ok, id === 47)
    assert.equal(calls.length, id === 47 ? 2 : 1)
    if (id === 47) assert.deepEqual(calls[1], ['DELETE', base + 'sets/47'])
  }
})
