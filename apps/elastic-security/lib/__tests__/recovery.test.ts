import deployValue from '../../config-types/value-lists/deploy'
import rollbackValue from '../../config-types/value-lists/rollback'
import deployException from '../../config-types/exception-lists/deploy'
import rollbackException from '../../config-types/exception-lists/rollback'
import deployTag from '../../config-types/tags/deploy'
import rollbackTag from '../../config-types/tags/rollback'
import driftTag from '../../config-types/tags/driftDetect'
import type { DeployContext, RollbackContext, DriftContext } from '@veltrixsecops/app-sdk'

function context(fields: Record<string, unknown>) {
  const items = [{ name: 'sample', fields }]
  const canvas = { items, sections: items }
  return {
    component: { hostname: 'https://kibana.invalid' },
    credential: { apiToken: 'test' },
    canvas,
    deployedConfig: canvas,
    settings: {},
  } as unknown as DeployContext & DriftContext
}
async function fixture(responses: [number, unknown][], work: (calls: RequestInit[]) => Promise<void>) {
  const previous = globalThis.fetch
  const calls: RequestInit[] = []
  globalThis.fetch = async (_, init) => {
    calls.push(init ?? {})
    const response = responses.shift()
    if (!response) throw Error('Unexpected request')
    return new Response(JSON.stringify(response[1]), { status: response[0] })
  }
  try {
    await work(calls)
    expect(responses).toHaveLength(0)
  } finally {
    globalThis.fetch = previous
  }
}
const fields = {
  name: 'sample',
  id: 'qa',
  list_id: 'qa',
  itemsJson: JSON.stringify([{ id: 'i', item_id: 'i', value: 'example' }]),
}
for (const [label, deploy, rollback] of [
  ['value', deployValue, rollbackValue],
  ['exception', deployException, rollbackException],
] as const) {
  describe(label + ' list recovery', () => {
    it('undoes a created list if its first item was rejected', async () => {
      await fixture(
        [
          [404, {}],
          [200, {}],
          [400, {}],
          [200, {}],
        ],
        async (calls) => {
          const ctx = context(fields)
          const result = await deploy(ctx)
          expect(result.success).toBe(false)
          expect(result.rollbackData).toBeDefined()
          const undo = await rollback({
            ...ctx,
            rollbackData: result.rollbackData,
          } as unknown as RollbackContext)
          expect(undo.success).toBe(true)
          expect(calls.map((c) => c.method)).toEqual(['GET', 'POST', 'POST', 'DELETE'])
        },
      )
    })
    it('restores metadata when fetching items fails after a successful update', async () => {
      await fixture(
        [
          [200, { name: 'prior', type: 'detection' }],
          [200, {}],
          [503, {}],
          [200, {}],
        ],
        async (calls) => {
          const ctx = context(fields)
          const result = await deploy(ctx)
          expect(result.success).toBe(false)
          const undo = await rollback({
            ...ctx,
            rollbackData: result.rollbackData,
          } as unknown as RollbackContext)
          expect(undo.success).toBe(true)
          expect(calls.map((c) => c.method)).toEqual(['GET', 'PUT', 'GET', 'PUT'])
          expect(JSON.parse(String(calls[3].body)).name).toBe('prior')
        },
      )
    })
    it('does not provide a delete operation for a failed create', async () => {
      await fixture(
        [
          [404, {}],
          [403, {}],
        ],
        async () => {
          const result = await deploy(context(fields))
          expect(result.success).toBe(false)
          expect(result.rollbackData).toBeUndefined()
        },
      )
    })
  })
}
describe('Kibana tag responses', () => {
  const old = { name: 'before', description: 'prior', color: '#0099AB' }
  const ctx = context({ name: 'after', id: 'tag', color: '#2244BB' })
  it('compares nested attributes and uses the original data on rollback', async () => {
    await fixture(
      [
        [200, { id: 'tag', data: old }],
        [200, {}],
        [200, { id: 'tag', data: { name: 'after', color: '#2244bb' } }],
        [200, {}],
      ],
      async (calls) => {
        const result = await deployTag(ctx)
        expect(result.success).toBe(true)
        expect((await driftTag(ctx)).hasDrift).toBe(false)
        expect(
          (await rollbackTag({ ...ctx, rollbackData: result.rollbackData } as unknown as RollbackContext))
            .success,
        ).toBe(true)
        expect(JSON.parse(String(calls[3].body))).toEqual(old)
      },
    )
  })
  it('refuses a mismatched read before writing', async () => {
    await fixture([[200, { id: 'other', data: old }]], async (calls) => {
      expect((await deployTag(ctx)).success).toBe(false)
      expect(calls).toHaveLength(1)
    })
  })
  it('does not delete a tag after a rejected upsert', async () => {
    await fixture(
      [
        [404, {}],
        [409, {}],
      ],
      async () => {
        const result = await deployTag(ctx)
        expect(result.success).toBe(false)
        expect(result.rollbackData).toBeUndefined()
      },
    )
  })
})
