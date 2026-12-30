import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { syncBuiltinESMExports } from 'node:module'
import https from 'node:https'
import type { DeployContext, RollbackContext, DriftContext } from '@veltrixsecops/app-sdk'
function mock(t: TestContext, ...replies: [number, unknown][]) {
  const calls: string[] = []
  const req = t.mock.method(
    https,
    'request',
    (input: { method: string; path: string }, callback: (r: EventEmitter) => void) => {
      calls.push(input.method + ' ' + input.path)
      const request = Object.assign(new EventEmitter(), {
        write: () => true,
        end: () => {
          const [statusCode, body] = replies.shift()!
          const response = Object.assign(new EventEmitter(), { statusCode })
          callback(response)
          response.emit('data', Buffer.from(JSON.stringify(body)))
          response.emit('end')
        },
      })
      return request
    },
  )
  syncBuiltinESMExports()
  t.after(() => {
    req.mock.restore()
    syncBuiltinESMExports()
  })
  return calls
}
const canvas = {
  items: [{ fields: { name: 'sample', entry: 'test.invalid', command: 'sample', filterText: 'test' } }],
}
const ctx = {
  component: { hostname: 'vendor.invalid' },
  credential: { username: 'test', apiToken: 'fixture' },
  canvas,
  deployedConfig: canvas,
} as unknown as DeployContext & DriftContext
const undo = (rollbackData: unknown) => ({ ...ctx, rollbackData }) as unknown as RollbackContext

import deploy from '../deploy'
import rollback from '../rollback'
import drift from '../driftDetect'
import group from '../../computer-groups/deploy'
import groupRollback from '../../computer-groups/rollback'
const prior = { data: { id: 10, name: 'sample', command: 'prior' } }
test('failure after delete retains prior state and allows restoration', async (t) => {
  const calls = mock(t, [200, prior], [200, {}], [503, {}], [404, {}], [201, { data: { id: 12 } }])
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  const back = await rollback(undo(result.rollbackData))
  assert.ok(back.success, back.message)
  assert.deepEqual(
    calls.map((c) => c.split(' ')[0]),
    ['GET', 'DELETE', 'POST', 'GET', 'POST'],
  )
})
test('a name reused by a different object cannot be deleted by rollback', async (t) => {
  const calls = mock(t, [404, {}], [201, { data: { id: 10 } }], [200, { data: { id: 20, name: 'sample' } }])
  const result = await deploy(ctx)
  assert.ok(result.success, result.message)
  assert.equal((await rollback(undo(result.rollbackData))).success, false)
  assert.equal(calls.length, 3)
})
test('missing object is drift and invalid object is unchecked', async (t) => {
  mock(t, [404, {}], [200, {}])
  assert.ok((await drift(ctx)).hasDrift)
  assert.equal((await drift(ctx)).checked, false)
})
test('incomplete prior state blocks destructive replacement', async (t) => {
  const calls = mock(t, [200, { data: { id: 1, name: 'sample' } }])
  assert.equal((await deploy(ctx)).success, false)
  assert.equal(calls.length, 1)
})
for (const [status, row] of [
  [403, {}],
  [200, { data: [], total: 4 }],
  [200, { data: [{ name: 'test' }] }],
  [
    200,
    {
      data: [
        { name: 'same', id: 1 },
        { name: 'Same', id: 2 },
      ],
    },
  ],
] as [number, unknown][]) {
  test('group inventory errors prevent writes ' + status + ' ' + JSON.stringify(row), async (t) => {
    const calls = mock(t, [status, row])
    assert.equal((await group(ctx)).success, false)
    assert.deepEqual(calls, ['GET /api/v2/groups'])
  })
}
test('unconfirmed group creation cannot report successful recovery', async (t) => {
  mock(t, [200, { data: [] }], [201, {}])
  const result = await group(ctx)
  assert.equal(result.success, false)
  assert.equal((await groupRollback(undo(result.rollbackData))).success, false)
})
