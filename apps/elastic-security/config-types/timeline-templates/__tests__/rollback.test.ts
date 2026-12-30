import rollback from '../rollback'
import type { RollbackContext } from '@veltrixsecops/app-sdk'

async function run(entry: Record<string, unknown>, status: number, value: unknown) {
  const original = globalThis.fetch
  const methods: string[] = []
  globalThis.fetch = async (_, init) => {
    methods.push(init?.method ?? 'GET')
    return new Response(JSON.stringify(value), { status })
  }
  try {
    const result = await rollback({
      component: { hostname: 'https://kibana.invalid' },
      credential: { apiToken: 'test' },
      settings: {},
      rollbackData: { previousState: [{ templateTimelineId: 'test', ...entry }] },
    } as unknown as RollbackContext)
    return { ok: result.success, methods }
  } finally {
    globalThis.fetch = original
  }
}
describe('Timeline recovery identity', () => {
  const replacement = { savedObjectId: 'new', templateTimelineId: 'test', version: '1' }
  it('requires confirmed absence when the create response lacked an ID', async () => {
    expect(await run({ existed: false }, 200, replacement)).toEqual({ ok: false, methods: ['GET'] })
    expect(await run({ existed: false }, 200, {})).toEqual({ ok: false, methods: ['GET'] })
    expect(await run({ existed: false }, 404, {})).toEqual({ ok: true, methods: ['GET'] })
  })
  it('does not overwrite a replacement or accept a missing restore payload', async () => {
    expect(await run({ existed: true, savedObjectId: 'old', prior: {} }, 200, replacement)).toEqual({
      ok: false,
      methods: ['GET'],
    })
    expect(await run({ existed: true }, 200, {})).toEqual({ ok: false, methods: [] })
  })
  it('tolerates a retry when the recorded object was already removed', async () => {
    expect(await run({ existed: false, savedObjectId: 'old' }, 404, {})).toEqual({
      ok: true,
      methods: ['DELETE'],
    })
  })
})
