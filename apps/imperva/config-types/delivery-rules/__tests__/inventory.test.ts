import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, DriftContext, RollbackContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import rollback from '../rollback'
import drift from '../driftDetect'
import deployAcl from '../../acl-rules/deploy'
import driftAcl from '../../acl-rules/driftDetect'
import deployDc from '../../data-centers/deploy'
import driftDc from '../../data-centers/driftDetect'
import rollbackDc from '../../data-centers/rollback'

function context(action = 'RULE_ACTION_REDIRECT') {
  const fields = {
    name: 'example',
    siteId: '123456',
    action,
    enabled: 'enabled',
    filter: 'CountryCode == "CN"',
    to: '/new',
    servers: [{ address: '192.0.2.1' }, { address: '192.0.2.2' }],
  }
  return {
    component: { hostname: 'vendor.invalid' },
    credential: { username: 'test', apiToken: 'dummy' },
    settings: {},
    canvas: { items: [{ fields }] },
  } as unknown as DeployContext & DriftContext
}
function vendor(t: TestContext, ...replies: unknown[]) {
  const calls: { url: string; body: URLSearchParams }[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, body: new URLSearchParams(String(init.body)) })
    assert.equal(init.method, 'POST')
    assert.ok(replies.length, 'Unexpected request')
    return Response.json(replies.shift())
  })
  return calls
}
function undo(ctx: DeployContext, rollbackData: unknown) {
  return { ...ctx, rollbackData } as unknown as RollbackContext
}

const rule = {
  id: 88,
  name: 'Example',
  action: 'RULE_ACTION_REDIRECT',
  filter: 'old',
  enabled: 'false',
  to: '/old',
}
test('delivery upsert ignores the same ACL name and restores the disabled prior rule', async (t) => {
  const calls = vendor(
    t,
    { res: 0, incap_rules: { All: [{ ...rule, id: 12 }] }, delivery_rules: { Redirect: [rule] } },
    { res: 0 },
    { res: 0 },
  )
  const ctx = context()
  const result = await deploy(ctx)
  assert.equal(result.success, true, result.message)
  assert.match(calls[1].url, /incapRules\/edit$/)
  assert.equal(calls[1].body.get('rule_id'), '88')
  assert.equal((await rollback(undo(ctx, result.rollbackData))).success, true)
  assert.equal(calls[2].body.get('enabled'), 'false')
  assert.equal(calls[2].body.get('to'), '/old')
})
for (const [action, family, bucket] of [
  ['RULE_ACTION_RATE', 'rate_rules', 'Rates'],
  ['RULE_ACTION_CUSTOM_ERROR_RESPONSE', 'custom_error_response_rules', 'RewriteResponse'],
]) {
  test('uses the dedicated ' + family + ' group', async (t) => {
    const calls = vendor(
      t,
      { res: 0, delivery_rules: [], [family]: { [bucket]: [{ ...rule, action }] } },
      { res: 0 },
    )
    const result = await deploy(context(action))
    assert.equal(result.success, true, result.message)
    assert.equal(calls[1].body.get('rule_id'), '88')
  })
}
for (const [name, apply, check, inventory, action] of [
  ['delivery', deploy, drift, { delivery_rules: [] }, 'RULE_ACTION_REDIRECT'],
  ['ACL', deployAcl, driftAcl, { incap_rules: { All: [] } }, 'RULE_ACTION_BLOCK'],
  ['origins', deployDc, driftDc, { DCs: [] }, ''],
] as const) {
  test(name + ' distinguishes missing objects from unreadable and paginated lists', async (t) => {
    const calls = vendor(t, { res: 0 }, { res: 0, ...inventory, has_more: true }, { res: 0, ...inventory })
    const ctx = context(action)
    assert.equal((await apply(ctx)).success, false)
    assert.equal((await check(ctx)).checked, false)
    const missing = await check(ctx)
    assert.equal(missing.hasDrift, true)
    assert.equal(missing.diffs[0].actual, 'missing')
    assert.equal(calls.length, 3)
    for (const call of calls) assert.match(call.url, /\/list$/)
  })
}
test('ambiguous or unidentified rules block writes', async (t) => {
  const calls = vendor(
    t,
    ...[[rule, { ...rule, id: 99 }], [{ ...rule, id: null }], [rule, { ...rule, name: 'other' }]].map(
      (rows) => ({ res: 0, delivery_rules: rows }),
    ),
  )
  for (let i = 0; i < 3; i++) assert.equal((await deploy(context())).success, false)
  assert.equal(calls.length, 3)
  for (const call of calls) assert.match(call.url, /\/list$/)
})
test('missing created rule ID blocks success during deploy and recovery', async (t) => {
  const calls = vendor(t, { res: 0, delivery_rules: [] }, { res: 0 })
  const ctx = context()
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  assert.equal((await rollback(undo(ctx, result.rollbackData))).success, false)
  assert.equal(calls.length, 2)
})
test('the created pool is recoverable if its origin lookup fails', async (t) => {
  const calls = vendor(t, { res: 0, DCs: [] }, { res: 0, datacenter_id: '42' }, { res: 0 }, { res: 0 })
  const ctx = context()
  const result = await deployDc(ctx)
  assert.equal(result.success, false)
  assert.equal((await rollbackDc(undo(ctx, result.rollbackData))).success, true)
  assert.match(calls[3].url, /dataCenters\/delete$/)
  assert.equal(calls[3].body.get('dc_id'), '42')
})
test('existing pool and added server can be restored after a later server failure', async (t) => {
  const calls = vendor(
    t,
    { res: 0, DCs: [{ id: '3', name: 'example', enabled: 'false', servers: [] }] },
    { res: 0 },
    { res: 0, server_id: '42' },
    { res: 1 },
    { res: 0 },
    { res: 0 },
  )
  const ctx = context()
  const result = await deployDc(ctx)
  assert.equal(result.success, false)
  assert.equal((await rollbackDc(undo(ctx, result.rollbackData))).success, true)
  assert.equal(calls[4].body.get('is_enabled'), 'false')
  assert.equal(calls[5].body.get('server_id'), '42')
})
