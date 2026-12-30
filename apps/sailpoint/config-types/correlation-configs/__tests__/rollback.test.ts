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
import rollback from '../rollback'
test('rollback restores assignments at the original source by PUT', async () => {
  const { calls, restore } = recordFetch([TOKEN, ok()])
  try {
    assert.ok(
      (await rollback(rollbackContext({ entries: [{ sourceId: 'source-1', prior: PRIOR }] }))).success,
    )
    const [write] = writeCalls(calls)
    assert.equal(write.method, 'PUT')
    assert.equal(pathOf(write), path)
    assert.deepEqual(bodyOf(write), PRIOR)
  } finally {
    restore()
  }
})
test('never delete a source for a legacy rollback receipt', async () => {
  const { calls, restore } = recordFetch([])
  try {
    assert.equal(
      (await rollback(rollbackContext({ entries: [{ id: 'old', existed: false }] }))).success,
      false,
    )
    assert.equal(calls.length, 0)
  } finally {
    restore()
  }
})
