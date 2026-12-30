import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, DriftContext, RollbackContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import drift from '../driftDetect'
import rollback from '../rollback'

const fields = { name: 'Example list', content: 'new,row' }
const canvas = { items: [{ fields }] }
const ctx = {
  component: { hostname: 'vendor.invalid' },
  credential: { apiToken: 'fixture' },
  canvas,
  deployedConfig: canvas,
} as unknown as DeployContext & DriftContext
const undo = (rollbackData: unknown) => rollback({ ...ctx, rollbackData } as unknown as RollbackContext)
function mock(t: TestContext, ...responses: [number, unknown][]) {
  const calls: { path: string; method: string; body?: unknown }[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({
      path: new URL(url).pathname,
      method: String(init.method),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    })
    const [status, body] = responses.shift()!
    return Response.json(body, { status })
  })
  return calls
}
test('reads the URL-encoded name once and restores prior rows by ID', async (t) => {
  const calls = mock(t, [200, { id: 11, content: [['old', 'row']] }], [200, {}], [200, {}])
  const result = await deploy(ctx)
  assert.ok(result.success, result.message)
  assert.ok((await undo(result.rollbackData)).success)
  assert.deepEqual(
    calls.map((c) => c.path),
    ['/rest/decided_list/Example%20list', '/rest/decided_list/11', '/rest/decided_list/11'],
  )
  assert.deepEqual(calls[2].body, { content: [['old', 'row']] })
})
test('incomplete or ambiguous read cannot trigger an update', async (t) => {
  const calls = mock(
    t,
    [200, { id: 5 }],
    [200, { id: 3, name: 'other', content: [] }],
    [403, {}],
    [200, { id: 7, content: [null] }],
  )
  for (let i = 0; i < 4; i++) assert.equal((await deploy(ctx)).success, false)
  assert.deepEqual(
    calls.map((c) => c.method),
    ['GET', 'GET', 'GET', 'GET'],
  )
})
test('distinguishes missing and unreadable lists during drift detection', async (t) => {
  mock(t, [404, {}], [503, {}], [200, { id: 3, content: [['new', 'row']] }])
  assert.ok((await drift(ctx)).hasDrift)
  assert.equal((await drift(ctx)).checked, false)
  assert.equal((await drift(ctx)).hasDrift, false)
})
test('a create with no ID requires manual verification', async (t) => {
  const calls = mock(t, [404, {}], [200, {}])
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  assert.equal((await undo(result.rollbackData)).success, false)
  assert.deepEqual(
    calls.map((c) => c.method),
    ['GET', 'POST'],
  )
})
