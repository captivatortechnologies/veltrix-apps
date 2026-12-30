import { validate, deploy, healthCheck, driftDetect, rollback } from '../directLinks'
import {
  deployContext,
  rollbackContext,
  driftContext,
  healthContext,
  notFound,
  ok,
  withFetch,
  unauthorized,
  writeCalls,
  API_BASE,
} from '../../../lib/__tests__/fakeOkta'
for (const kind of ['grants', 'users'] as const) {
  const user = kind === 'users'
  const fields = user
    ? { appId: '0oaAPP', userId: '00uUSER' }
    : { appId: '0oaAPP', scopeId: 'okta.groups.read' }
  const opts = { sections: [{ name: 'Link', fields }] }
  const live = user
    ? { id: '00uUSER', scope: 'USER', created: '2026-01-01' }
    : { id: 'grant1', scopeId: fields.scopeId, issuer: new URL(API_BASE).origin }
  const missing = user ? notFound() : ok([])
  const found = user ? ok(live) : ok([live])
  describe(kind, () => {
    it('rejects invalid and duplicate fields before any writes', async () => {
      expect(
        (await validate(kind)(deployContext({ sections: [...opts.sections, ...opts.sections] }))).valid,
      ).toBe(false)
      expect(
        (
          await validate(kind)(
            deployContext({
              sections: [
                { name: 'unsafe', fields: { ...fields, userId: '../admin', scopeId: 'okta.users.manage' } },
              ],
            }),
          )
        ).valid,
      ).toBe(false)
    })
    it('creates and removes only the new assignment', async () => {
      await withFetch([missing, ok(live, 201), found, ok({}, 204)], async (calls) => {
        const r = await deploy(kind)(deployContext(opts))
        expect(r.success).toBe(true)
        expect((await rollback(kind)(rollbackContext(r.rollbackData))).success).toBe(true)
        expect(writeCalls(calls).map((c) => c.method)).toEqual(['POST', 'DELETE'])
        expect(calls[3].path).toBe('/apps/0oaAPP/' + kind + '/' + live.id)
      })
    })
    it('preserves existing access on rollback', async () => {
      await withFetch([found], async (calls) => {
        const r = await deploy(kind)(deployContext(opts))
        expect(r.success).toBe(true)
        expect((await rollback(kind)(rollbackContext(r.rollbackData))).success).toBe(true)
        expect(writeCalls(calls)).toHaveLength(0)
      })
    })
    it('distinguishes missing from inaccessible', async () => {
      await withFetch([found, missing, unauthorized()], async () => {
        expect((await healthCheck(kind)(healthContext(opts))).healthy).toBe(true)
        expect((await driftDetect(kind)(driftContext(opts))).hasDrift).toBe(true)
        expect((await driftDetect(kind)(driftContext(opts))).checked).toBe(false)
      })
    })
  })
}
it('never converts inherited assignments', async () => {
  await withFetch([ok({ id: '00uUSER', scope: 'GROUP' })], async (calls) => {
    const r = await deploy('users')(
      deployContext({ sections: [{ name: 'Group', fields: { appId: '0oaAPP', userId: '00uUSER' } }] }),
    )
    expect(r.success).toBe(false)
    expect(writeCalls(calls)).toHaveLength(0)
  })
})
