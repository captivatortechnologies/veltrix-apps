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
import health from '../healthCheck'
for (const status of [200, 403, 404])
  test('source health ' + status, async () => {
    const { calls, restore } = recordFetch([
      TOKEN,
      status === 200 ? resource(PRIOR) : iscError(status, 'unavailable'),
    ])
    try {
      const result = await health({ ...healthContext(), canvas: canvas([configItem()]) })
      assert.equal(result.healthy, status === 200)
      assert.equal(pathOf(vendorCalls(calls)[0]), path)
      assert.equal(writeCalls(calls).length, 0)
    } finally {
      restore()
    }
  })
