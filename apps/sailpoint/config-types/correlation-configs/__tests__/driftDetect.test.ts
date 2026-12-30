import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TOKEN,
  recordFetch,
  vendorCalls,
  pathOf,
  bodyOf,
  resource,
  iscError,
  ok,
  writeCalls,
  deployContext,
  rollbackContext,
  driftContext,
  healthContext,
  canvas,
} from '../../../lib/__tests__/fakeIsc'
import { configItem, inSyncCorrelationConfig, liveCorrelationConfig, PRIOR } from './fixtures'
const path = '/v2026/sources/source-1/correlation-config'
import drift from '../driftDetect'
for (const [state, reply] of [
  ['match', resource(inSyncCorrelationConfig())],
  ['changed', resource(liveCorrelationConfig())],
  ['unknown', iscError(403, 'denied')],
  ['invalid', resource({})],
] as const)
  test('source correlation ' + state, async () => {
    const { calls, restore } = recordFetch([TOKEN, reply])
    try {
      const result = await drift(driftContext([configItem()]))
      assert.equal(result.hasDrift, state === 'changed')
      assert.equal(result.checked, ['match', 'changed'].includes(state))
      assert.equal(pathOf(vendorCalls(calls)[0]), path)
      assert.equal(writeCalls(calls).length, 0)
    } finally {
      restore()
    }
  })
