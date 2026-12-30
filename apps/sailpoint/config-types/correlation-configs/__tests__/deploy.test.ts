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
import deploy from '../deploy'
test('reads and replaces the existing source and snapshots the original mapping', async () => {
  const { calls, restore } = recordFetch([TOKEN, resource(liveCorrelationConfig()), ok()])
  try {
    const result = await deploy(deployContext([configItem()]))
    assert.equal(result.success, true)
    const ops = vendorCalls(calls)
    assert.deepEqual(
      ops.map((x) => [x.method, pathOf(x)]),
      [
        ['GET', path],
        ['PUT', path],
      ],
    )
    assert.deepEqual(bodyOf(ops[1]), inSyncCorrelationConfig())
    assert.deepEqual(result.rollbackData, { entries: [{ sourceId: 'source-1', prior: PRIOR }] })
  } finally {
    restore()
  }
})
for (const resp of [iscError(403, 'denied'), iscError(404, 'missing'), resource({}), resource([])])
  test('never creates a missing or unreadable source ' + JSON.stringify(resp).slice(0, 45), async () => {
    const { calls, restore } = recordFetch([TOKEN, resp])
    try {
      assert.equal((await deploy(deployContext([configItem()]))).success, false)
      assert.equal(writeCalls(calls).length, 0)
    } finally {
      restore()
    }
  })
test('no mutation for legacy configs with no source', async () => {
  const { calls, restore } = recordFetch([])
  try {
    assert.equal((await deploy(deployContext([configItem({ sourceId: '' })]))).success, false)
    assert.equal(writeCalls(calls).length, 0)
  } finally {
    restore()
  }
})
