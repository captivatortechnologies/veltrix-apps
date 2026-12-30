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
import feed from '../../intelfeed/deploy'
import feedDrift from '../../intelfeed/driftDetect'
for (const [title, apply, check] of [
  ['tags', deploy, drift],
  ['feed', feed, feedDrift],
] as const) {
  test(title + ' refuses unavailable or malformed inventory', async (t) => {
    const calls = mock(t, [503, {}], [200, {}], [200, {}], [200, []])
    assert.equal((await apply(ctx)).success, false)
    assert.equal((await apply(ctx)).success, false)
    assert.equal((await check(ctx)).checked, false)
    assert.ok((await check(ctx)).hasDrift)
    assert.ok(calls.every((c) => c.startsWith('GET ')))
  })
}
test('unconfirmed tag identity cannot result in a delete', async (t) => {
  const calls = mock(t, [200, []], [200, {}], [200, []])
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  assert.equal((await rollback(undo(result.rollbackData))).success, false)
  assert.deepEqual(calls, ['GET /tags', 'POST /tags', 'GET /tags'])
})
