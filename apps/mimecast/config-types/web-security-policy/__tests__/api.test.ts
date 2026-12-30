import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { DeployContext, DriftContext, RollbackContext } from '@veltrixsecops/app-sdk'
import deploy from '../deploy'
import drift from '../driftDetect'
import rollback from '../rollback'
import health from '../healthCheck'

function context(id?: string) {
  const canvas = {
    canvasId: 'c',
    items: [
      {
        id: 'one',
        name: 'Test',
        fields: { description: 'Test', policyId: id, urls: 'block domain example.org' },
      },
    ],
  }
  return {
    settings: {},
    canvas,
    deployedConfig: canvas,
    credential: { username: 'fixture', password: 'fixture' },
    platform: { getLatestDeployment: async () => null },
  } as unknown as DeployContext & DriftContext & RollbackContext
}
const live = {
  id: 'rule',
  description: 'Test',
  policies: [
    {
      id: 'target',
      policy: { enabled: true, from: { type: 'everyone' }, to: { type: 'everyone' }, comment: 'retain' },
    },
  ],
  urls: [{ action: 'allow', type: 'domain', value: 'example.org' }],
}
async function exercise(
  fn: (calls: { op: string; body: any }[]) => Promise<void>,
  read: unknown = live,
  failCreate = false,
) {
  const original = globalThis.fetch,
    calls: { op: string; body: any }[] = []
  globalThis.fetch = async (url, init) => {
    const op = String(url).split('/').pop()!
    if (op === 'token') return Response.json({ access_token: 'fixture', expires_in: 300 })
    const body = JSON.parse(String(init?.body)).data[0]
    calls.push({ op, body })
    if (failCreate) throw Error('simulated lost response')
    return Response.json({
      fail: [],
      data: [
        op.startsWith('get-')
          ? read
          : op.startsWith('delete-')
            ? { deleted: true, id: body.id }
            : { ...body, id: 'rule' },
      ],
    })
  }
  try {
    await fn(calls)
  } finally {
    globalThis.fetch = original
  }
}

test('updates the same secure policy and restores its target without deleting it', async () => {
  await exercise(async (calls) => {
    const ctx = context('rule')
    const applied = await deploy(ctx)
    assert.equal(applied.success, true, applied.message)
    assert.deepEqual(calls[0].body, { id: 'rule' })
    assert.equal(calls[1].body.policies[0].id, 'target')
    assert.equal(calls[1].body.policies[0].comment, 'retain')
    assert.equal(calls[1].body.urls[0].action, 'block')
    assert.equal((await rollback({ ...ctx, rollbackData: applied.rollbackData! })).success, true)
    assert.deepEqual(
      calls.map((c) => c.op),
      ['get-policy-with-targets', 'update-policy-with-targets', 'update-policy-with-targets'],
    )
    assert.equal(calls[2].body.urls[0].action, 'allow')
    assert.equal((await health(ctx)).healthy, true)
    assert.equal((await drift(ctx)).hasDrift, true)
  })
})

test('creates one policy then rolls back using the returned secure ID', async () => {
  await exercise(async (calls) => {
    const ctx = context()
    const result = await deploy(ctx)
    assert.equal(result.success, true, result.message)
    assert.equal((await rollback({ ...ctx, rollbackData: result.rollbackData! })).success, true)
    assert.deepEqual(
      calls.map((c) => c.op),
      ['create-policy-with-targets', 'delete-policy-with-targets'],
    )
    assert.deepEqual(calls[1].body, { id: 'rule' })
  })
})
test('incomplete reads and ambiguous writes cannot silently succeed', async () => {
  await exercise(
    async (calls) => {
      const ctx = context('rule')
      assert.equal((await deploy(ctx)).success, false)
      assert.equal((await drift(ctx)).checked, false)
      assert.equal((await health(ctx)).healthy, false)
      assert.equal(
        calls.every((c) => c.op === 'get-policy-with-targets'),
        true,
      )
    },
    { id: 'rule' },
  )
  await exercise(
    async (calls) => {
      assert.equal((await deploy(context())).success, false)
      assert.equal(calls.length, 1)
    },
    live,
    true,
  )
})
