import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, RollbackContext, DriftContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import rollback from '../rollback'
import drift from '../driftDetect'

const fields = { name: 'notify', url: 'https://test.invalid/hook' }
const canvas = { items: [{ fields }] }
const ctx = {
  component: { hostname: 'vendor.invalid' },
  credential: { apiToken: 'test' },
  settings: {},
  canvas,
  deployedConfig: canvas,
} as unknown as DeployContext & DriftContext
function undo(rollbackData: unknown) {
  return rollback({ ...ctx, rollbackData } as unknown as RollbackContext)
}
function http(t: TestContext, ...replies: [number, unknown][]) {
  const methods: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    methods.push(String(init.method))
    const [status, body] = replies.shift()!
    return Response.json(body, { status })
  })
  return methods
}
for (const status of [401, 403, 503])
  test('no write after HTTP ' + status, async (t) => {
    const calls = http(t, [status, {}])
    assert.equal((await deploy(ctx)).success, false)
    assert.deepEqual(calls, ['GET'])
  })
for (const row of [
  {},
  { ...fields, name: 'other' },
  { ...fields, password: '***' },
  { ...fields, headers: { Authorization: '***' } },
]) {
  test('unusable webhook state blocks update ' + Object.keys(row).join(','), async (t) => {
    const calls = http(t, [200, row])
    assert.equal((await deploy(ctx)).success, false)
    assert.deepEqual(calls, ['GET'])
  })
}
test('create conflict cannot authorize a rollback delete', async (t) => {
  const calls = http(t, [404, {}], [409, {}])
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  assert.equal((await undo(result.rollbackData)).success, false)
  assert.deepEqual(calls, ['GET', 'POST'])
})
test('confirmed creation can be rolled back', async (t) => {
  const calls = http(t, [404, {}], [201, {}], [200, {}])
  const result = await deploy(ctx)
  assert.ok(result.success, result.message)
  assert.ok((await undo(result.rollbackData)).success)
  assert.deepEqual(calls, ['GET', 'POST', 'DELETE'])
})
test('restores the prior webhook and hides header values in drift', async (t) => {
  const prior = { ...fields, url: 'https://test.invalid/old', headers: { 'X-Trace': 'hidden-value' } }
  const calls = http(t, [200, prior], [200, {}], [200, prior], [200, {}])
  const result = await deploy(ctx)
  assert.ok(result.success, result.message)
  const report = await drift(ctx)
  assert.ok(report.hasDrift)
  assert.ok(!JSON.stringify(report).includes('hidden-value'))
  assert.ok((await undo(result.rollbackData)).success)
  assert.deepEqual(calls, ['GET', 'PUT', 'GET', 'PUT'])
})

import { listPolicies } from '../../../lib/xrayPolicies'
import { listCurationPolicies } from '../../curation-policies/deploy'
import { XrayClient } from '../../../lib/xrayApi'
test('incomplete policy inventories cannot authorize new policies', async (t) => {
  const client = new XrayClient({ host: 'vendor.invalid', token: 'fixture', timeoutMs: 500 })
  http(t, [200, {}], [200, [{ name: 'X' }, { name: 'x' }]], [200, { data: [], total_count: 4 }], [200, []])
  await assert.rejects(listPolicies(client))
  await assert.rejects(listPolicies(client))
  await assert.rejects(listCurationPolicies(client))
  assert.deepEqual(await listPolicies(client), [])
})
