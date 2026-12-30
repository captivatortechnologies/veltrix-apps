import { test } from 'node:test'
import assert from 'node:assert/strict'
import validate from '../validate'
import {
  buildCustomRuleBody,
  extractCustomRuleFields,
  normalizeName,
  parseJsonArray,
  readStringArray,
  ruleIdFromResponse,
  stripRuleId,
} from '../_shared'
import type { PipelineContext } from '@veltrixsecops/app-sdk'

function toItems(list: Array<Record<string, unknown>>) {
  return list.map((fields, i) => ({ id: `i${i}`, name: String(fields.name ?? i), fields }))
}

function ctxOf(list: Array<Record<string, unknown>>): PipelineContext {
  return { canvas: { items: toItems(list) } } as unknown as PipelineContext
}

const good = {
  name: 'S3 buckets must enable encryption',
  description: 'Flags any S3 bucket without default encryption enabled.',
  categories: ['security'],
  riskLevel: 'HIGH',
  provider: 'aws',
  service: 'S3',
  resourceType: 'bucket',
  enabled: true,
  attributes: JSON.stringify([{ name: 'encryption', path: '$.ServerSideEncryptionConfiguration' }]),
  eventRules: JSON.stringify([
    { conditions: { field: 'encryption', operator: 'exists' }, description: 'Encryption must be configured' },
  ]),
}

// --- validate -----------------------------------------------------------------

test('validate accepts a well-formed custom rule', async () => {
  const res = await validate(ctxOf([good]))
  assert.equal(res.valid, true)
  assert.equal(res.errors.length, 0)
})

test('validate rejects a missing name', async () => {
  const res = await validate(ctxOf([{ ...good, name: '' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'EMPTY_NAME'))
})

test('validate rejects an empty categories list', async () => {
  const res = await validate(ctxOf([{ ...good, categories: [] }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'EMPTY_CATEGORIES'))
})

test('validate rejects an unknown category', async () => {
  const res = await validate(ctxOf([{ ...good, categories: ['not-a-category'] }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'INVALID_CATEGORY'))
})

test('validate rejects an unknown risk level', async () => {
  const res = await validate(ctxOf([{ ...good, riskLevel: 'CATASTROPHIC' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'INVALID_RISK_LEVEL'))
})

test('validate rejects an unknown provider', async () => {
  const res = await validate(ctxOf([{ ...good, provider: 'ibmCloud' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'INVALID_PROVIDER'))
})

test('validate rejects malformed attributes JSON', async () => {
  const res = await validate(ctxOf([{ ...good, attributes: '{not json' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'INVALID_ATTRIBUTES_JSON'))
})

test('validate rejects an empty attributes array', async () => {
  const res = await validate(ctxOf([{ ...good, attributes: '[]' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'EMPTY_ATTRIBUTES'))
})

test('validate rejects an empty eventRules array', async () => {
  const res = await validate(ctxOf([{ ...good, eventRules: '[]' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'EMPTY_EVENT_RULES'))
})

test('validate warns when an attribute is missing name/path', async () => {
  const res = await validate(ctxOf([{ ...good, attributes: JSON.stringify([{ foo: 'bar' }]) }]))
  assert.equal(res.valid, true)
  assert.ok(res.warnings.some((w) => w.code === 'ATTRIBUTE_SHAPE_UNVERIFIED'))
})

test('validate rejects a duplicate name', async () => {
  const res = await validate(ctxOf([good, { ...good, description: 'copy' }]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((w) => w.code === 'DUPLICATE_NAME'))
})

test('validate errors when there are no items', async () => {
  const res = await validate(ctxOf([]))
  assert.equal(res.valid, false)
  assert.ok(res.errors.some((e) => e.code === 'EMPTY'))
})

// --- _shared helpers ----------------------------------------------------------

test('readStringArray accepts an array or a comma/newline separated string', () => {
  assert.deepEqual(readStringArray(['security', 'security', 'reliability']), ['security', 'reliability'])
  assert.deepEqual(readStringArray('security,reliability'), ['security', 'reliability'])
  assert.deepEqual(readStringArray(undefined), [])
})

test('parseJsonArray parses a JSON array and rejects non-array JSON', () => {
  assert.deepEqual(parseJsonArray('[1,2]', 'x').value, [1, 2])
  assert.equal(parseJsonArray('{"a":1}', 'x').value, null)
  assert.equal(parseJsonArray('not json', 'x').error?.includes('not valid JSON'), true)
  assert.deepEqual(parseJsonArray('', 'x'), { value: [], error: null })
})

test('extractCustomRuleFields parses categories and enabled from raw canvas fields', () => {
  const fields = extractCustomRuleFields({ ...good, enabled: false })
  assert.deepEqual(fields.categories, ['security'])
  assert.equal(fields.enabled, false)
  assert.equal(fields.name, good.name)
})

test('buildCustomRuleBody omits optional fields when blank', () => {
  const fields = extractCustomRuleFields({ ...good, resolutionReferenceLink: '', remediationNote: '' })
  const body = buildCustomRuleBody(fields, [{ name: 'a', path: '$.a' }], [{ conditions: {} }])
  assert.equal('resolutionReferenceLink' in body, false)
  assert.equal('remediationNote' in body, false)
  assert.equal(body.name, good.name)
})

test('ruleIdFromResponse reads the id when present', () => {
  assert.equal(ruleIdFromResponse({ id: 'rule-123' }), 'rule-123')
  assert.equal(ruleIdFromResponse({}), null)
  assert.equal(ruleIdFromResponse(null), null)
})

test('stripRuleId removes only the id key', () => {
  const stripped = stripRuleId({ id: 'rule-123', name: 'x', enabled: true })
  assert.deepEqual(stripped, { name: 'x', enabled: true })
})

test('normalizeName trims and lowercases', () => {
  assert.equal(normalizeName('  My Rule '), 'my rule')
  assert.equal(normalizeName(undefined), '')
})

import deploy from '../deploy'
import drift from '../driftDetect'
import health from '../healthCheck'
import rollback from '../rollback'

const path = '/beta/cloudPosture/customRules'
const rule = {
  ...good,
  id: 'r1',
  attributes: JSON.parse(good.attributes),
  eventRules: JSON.parse(good.eventRules),
}
function setup(t: import('node:test').TestContext, fields = {}, previous: unknown = null) {
  const ctx = {
    ...ctxOf([{ ...good, ...fields }]),
    component: { hostname: 'api.invalid' },
    settings: {},
    credential: { apiToken: 'offline' },
    platform: { getLatestDeployment: async () => previous },
  } as unknown as Parameters<typeof deploy>[0]
  const calls: string[] = []
  const queue: Response[] = []
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    calls.push(init.method + ' ' + new URL(input).pathname)
    const res = queue.shift()
    if (!res) throw Error('Unexpected request')
    return res
  })
  return { ctx, calls, queue }
}

test('health and the next canary step use the current target ID before the first successful deployment', async (t) => {
  const { ctx, calls, queue } = setup(t, { createNew: true })
  const current = { ...ctx, currentRollbackData: { previous: [{ itemId: 'i0', name: good.name, createdId: 'r1' }] } }
  queue.push(Response.json(rule), Response.json(rule), new Response(null, { status: 204 }))
  assert.equal((await health(current)).healthy, true)
  assert.equal((await deploy(current)).success, true)
  assert.deepEqual(calls, ['GET ', 'GET ', 'PATCH '].map((m) => m + path + '/r1'))
})

test('create records Location, reuses the saved ID, and supports rollback', async (t) => {
  const { ctx, calls, queue } = setup(t, { createNew: true })
  queue.push(new Response(null, { status: 201, headers: { Location: path + '/r1' } }))
  const result = await deploy(ctx)
  assert.equal(result.success, true, result.message)
  const saved = {
    ...ctx,
    platform: { ...ctx.platform, getLatestDeployment: async () => result },
  } as unknown as typeof ctx
  queue.push(Response.json(rule), new Response(null, { status: 204 }))
  const update = await deploy(saved)
  assert.equal(update.success, true, update.message)
  queue.push(Response.json({ ...rule, enabled: false }))
  assert.equal((await drift(saved as unknown as Parameters<typeof drift>[0])).hasDrift, true)
  queue.push(Response.json(rule))
  assert.equal((await health(saved as Parameters<typeof health>[0])).healthy, true)
  for (const change of [update, result]) {
    queue.push(new Response(null, { status: 204 }))
    assert.equal(
      (
        await rollback({ ...ctx, rollbackData: change.rollbackData } as unknown as Parameters<
          typeof rollback
        >[0])
      ).success,
      true,
    )
  }
  assert.deepEqual(calls, [
    'POST ' + path,
    ...['GET', 'PATCH', 'GET', 'GET', 'PATCH', 'DELETE'].map((m) => m + ' ' + path + '/r1'),
  ])
})
for (const status of [401, 403, 404, 429, 503, 200])
  test('untrusted rule response blocks changes and health ' + status, async (t) => {
    const { ctx, calls, queue } = setup(t, { ruleId: 'r1' })
    for (let i = 0; i < 3; i++) queue.push(Response.json({ ...rule, id: 'other' }, { status }))
    assert.equal((await deploy(ctx)).success, false)
    assert.equal((await health(ctx as Parameters<typeof health>[0])).healthy, false)
    assert.equal((await drift(ctx as unknown as Parameters<typeof drift>[0])).checked, false)
    assert.deepEqual(calls, Array(3).fill('GET ' + path + '/r1'))
  })
test('a missing ID never implies permission to create', async (t) => {
  const { ctx, calls } = setup(t)
  assert.equal((await deploy(ctx)).success, false)
  assert.deepEqual(calls, [])
})
test('missing or foreign creation identity cannot silently pass rollback', async (t) => {
  const { ctx, queue, calls } = setup(t, { createNew: true })
  queue.push(
    new Response(null, { status: 201, headers: { location: 'https://other.invalid' + path + '/r1' } }),
  )
  const result = await deploy(ctx)
  assert.equal(result.success, false)
  assert.equal(
    (
      await rollback({ ...ctx, rollbackData: result.rollbackData } as unknown as Parameters<
        typeof rollback
      >[0])
    ).success,
    false,
  )
  assert.deepEqual(calls, ['POST ' + path])
})
