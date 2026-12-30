import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, RollbackContext, DriftContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import rollback from '../rollback'
import drift from '../driftDetect'

test('create uses the returned ID and drift checks scope before update and rollback', async () => {
  const original = globalThis.fetch
  const calls: string[] = []
  const fields = { name: 'Fixture', filterType: 'cloud_providers', filterValues: ['aws'] }
  const canvas = { canvasId: 'c', items: [{ id: 'i', name: 'Fixture', fields }] }
  let latest: unknown = null,
    unreadable = false
  const ctx = {
    credential: { apiToken: 'fixture' },
    settings: {},
    component: { hostname: 'vendor.invalid' },
    canvas,
    deployedConfig: canvas,
    platform: { getLatestDeployment: async () => latest },
  } as unknown as DeployContext & RollbackContext & DriftContext
  let row: any
  globalThis.fetch = async (url, init) => {
    const method = init?.method
    calls.push(method + ' ' + new URL(String(url)).pathname)
    if (unreadable) return Response.json({ message: 'not found' }, { status: 404 })
    if (method === 'POST' || method === 'PUT') row = { ...JSON.parse(String(init?.body)), id: 'unit' }
    return Response.json({ data: row })
  }
  try {
    const result = await deploy(ctx)
    assert.equal(result.success, true, result.message)
    latest = result
    assert.deepEqual(row.config, { some: { CloudProviders: ['aws'] } })
    assert.equal((await drift(ctx)).hasDrift, false)
    row.config = { some: { CustomTags: ['aws'] } }
    assert.equal((await drift(ctx)).hasDrift, true)
    unreadable = true
    assert.equal((await deploy(ctx)).success, false)
    assert.deepEqual(calls, [
      'POST /api/business_units',
      'GET /api/business_units/unit',
      'GET /api/business_units/unit',
      'GET /api/business_units/unit',
    ])
    unreadable = false
    const update = await deploy(ctx)
    assert.equal(update.success, true, update.message)
    assert.equal((await rollback({ ...ctx, rollbackData: update.rollbackData! })).success, true)
    assert.deepEqual(row.config, { some: { CustomTags: ['aws'] } })
    assert.equal((await rollback({ ...ctx, rollbackData: result.rollbackData! })).success, true)
    assert.equal(calls[calls.length - 1], 'DELETE /api/business_units/unit')
  } finally {
    globalThis.fetch = original
  }
})
