import { test } from 'node:test'
import assert from 'node:assert/strict'
import deploy from '../deploy'
import driftDetect from '../driftDetect'
import rollback from '../rollback'

test('partial Guardian deployment and rollback never rewrite unrelated factors', async t => {
  const writes: string[] = []
  let policy: string[] = []
  let otp = false
  let readable = true
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.split('/').pop()
    if (path === 'token') return Response.json({ access_token: 'offline' })
    if (init.method === 'GET') {
      if (path === 'policies') return Response.json(policy)
      return Response.json(readable ? [{ name: 'otp', enabled: otp }, { name: 'sms', enabled: true }] : [])
    }
    writes.push(String(path))
    const body = JSON.parse(String(init.body))
    if (path === 'policies') policy = body
    if (path === 'otp') otp = body.enabled
    return Response.json(body)
  })
  const input = {
    component: { hostname: 'test.example.invalid' },
    credential: { username: 'fixture', apiToken: 'fake' },
    canvas: { items: [{ fields: { policy: 'confidence-score', factor_otp: true } }] },
  }
  const result = await deploy(input as unknown as Parameters<typeof deploy>[0])
  assert.equal(result.success, true)
  const ctx = input as unknown as Parameters<typeof driftDetect>[0]
  assert.equal((await driftDetect(ctx)).hasDrift, false)
  otp = false
  assert.equal((await driftDetect(ctx)).diffs[0].field, 'factors.otp')
  otp = true
  const undo = { ...input, rollbackData: result.rollbackData }
  assert.equal((await rollback(undo as unknown as Parameters<typeof rollback>[0])).success, true)
  assert.deepEqual(policy, [])
  assert.equal(otp, false)
  readable = false
  assert.equal((await driftDetect(ctx)).checked, false)
  assert.equal((await deploy(input as unknown as Parameters<typeof deploy>[0])).success, false)
  assert.deepEqual(writes, ['policies', 'otp', 'policies', 'otp'])
})
