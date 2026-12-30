import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enabledClients, reconcileClients } from '../enabledClients'
import { listAllPages } from '../../../lib/auth0Api'
import driftDetect from '../driftDetect'
import deploy from '../deploy'
import rollback from '../rollback'

const base = 'https://test.example.invalid/api/v2'

test('connection update and rollback use the dedicated endpoint and preserve unrelated options', async t => {
  let name = 'Old'
  const ids = new Set(['prior'])
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/oauth/token')) return Response.json({ access_token: 'offline' })
    const path = new URL(url).pathname
    if (init.method === 'GET') {
      if (path.endsWith('/connections')) {
        return Response.json([{ id: 'con_12345', name: 'fixture', strategy: 'auth0', display_name: name }])
      }
      assert.ok(path.endsWith('/connections/con_12345/clients'))
      return Response.json({ clients: [...ids].map(client_id => ({ client_id })) })
    }
    assert.equal(init.method, 'PATCH')
    calls.push(path)
    const body = JSON.parse(String(init.body))
    if (path.endsWith('/clients')) {
      for (const row of body) row.status ? ids.add(row.client_id) : ids.delete(row.client_id)
    } else {
      assert.deepEqual(Object.keys(body), ['display_name'])
      name = body.display_name
    }
    return new Response(null, { status: 204 })
  })
  const fields = { name: 'fixture', strategy: 'auth0', display_name: 'New', enabled_clients: 'one,two' }
  const input = {
    component: { hostname: 'test.example.invalid' }, credential: { username: 'fixture', apiToken: 'fake' },
    canvas: { items: [{ fields }] },
  }
  const result = await deploy(input as unknown as Parameters<typeof deploy>[0])
  assert.equal(result.success, true)
  assert.equal(name, 'New')
  assert.deepEqual([...ids], ['one', 'two'])
  const check = input as unknown as Parameters<typeof driftDetect>[0]
  assert.equal((await driftDetect(check)).hasDrift, false)
  ids.delete('one')
  assert.equal((await driftDetect(check)).diffs[0].field, 'fixture.enabled_clients')
  const undo = { ...input, rollbackData: result.rollbackData }
  assert.equal((await rollback(undo as unknown as Parameters<typeof rollback>[0])).success, true)
  assert.deepEqual([...ids], ['prior'])
  assert.equal(name, 'Old')
  assert.equal(calls.length, 4)
  Object.assign(fields, { options: '{"disable_signup":true}' })
  assert.equal((await driftDetect(check)).checked, false)
  assert.equal((await deploy(input as unknown as Parameters<typeof deploy>[0])).success, false)
  assert.equal(calls.length, 4)
})

test('lists linked clients using encoded checkpoints, de-duplicates and patches only changed links in batches', async t => {
  const calls: string[] = []
  const patches: unknown[][] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url)
    if (init.method === 'PATCH') {
      patches.push(JSON.parse(String(init.body)))
      return new Response(null, { status: 204 })
    }
    return Response.json(calls.length === 1
      ? { clients: [{ client_id: 'stay' }], next: 'a+b/' }
      : { clients: [{ client_id: 'stay' }, { client_id: 'remove' }] })
  })
  const before = await enabledClients(base, 'con_123', 'fake')
  assert.deepEqual(before, ['stay', 'remove'])
  const endpoint = base + '/connections/con_123/clients'
  assert.equal(calls[1], endpoint + '?take=100&from=a%2Bb%2F')
  const added = Array.from({ length: 50 }, (_, i) => 'client' + i)
  await reconcileClients(base, 'con_123', 'fake', before, ['stay', ...added])
  assert.deepEqual(calls.slice(2), [endpoint, endpoint])
  assert.deepEqual(patches.map(batch => batch.length), [50, 1])
  assert.deepEqual(patches.flat(), [
    { client_id: 'remove', status: false }, ...added.map(client_id => ({ client_id, status: true })),
  ])
})

test('refuses repeated checkpoints, malformed pages and incomplete offset lists', async t => {
  let page: unknown = { clients: [], next: 'same' }
  t.mock.method(globalThis, 'fetch', async () => Response.json(page))
  await assert.rejects(enabledClients(base, 'a', 'fake'), /cursor/)
  page = { clients: [{}] }
  await assert.rejects(enabledClients(base, 'a', 'fake'), /client ID/)
  await assert.rejects(listAllPages(() => base, 'fake'), /Invalid Auth0 list/)
  page = [{}]
  await assert.rejects(listAllPages(() => base, 'fake', { perPage: 1, maxPages: 1 }), /pagination limit/)
})

test('missing connection is drift only after a complete read', async t => {
  let page: unknown = []
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json(url.endsWith('/oauth/token') ? { access_token: 'fake' } : page))
  const ctx = {
    component: { hostname: 'test.example.invalid' },
    credential: { username: 'fixture', apiToken: 'fake' },
    canvas: { items: [{ fields: { name: 'fixture', strategy: 'auth0' } }] },
  } as unknown as Parameters<typeof driftDetect>[0]
  const result = await driftDetect(ctx)
  assert.equal(result.hasDrift, true)
  assert.equal(result.diffs[0].field, 'fixture.exists')
  page = {}
  assert.equal((await driftDetect(ctx)).checked, false)
})
