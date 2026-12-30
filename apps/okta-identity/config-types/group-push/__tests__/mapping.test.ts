import { deploy, rollback, healthCheck, driftDetect } from '../mapping'
import {
  deployContext,
  rollbackContext,
  healthContext,
  driftContext,
  ok,
  notFound,
  withFetch,
  writeCalls,
} from '../../../lib/__tests__/fakeOkta'
const fields = { appId: '0oaAPP', sourceGroupId: '00gSRC', targetGroupId: 'target1' }
const options = { sections: [{ name: 'Example', fields }] }
const mapping = { ...fields, id: 'mapped', status: 'INACTIVE' }
it('stages an inactive link and unlinks without deleting the target group', async () => {
  await withFetch(
    [ok([]), notFound(), ok(mapping, 201), ok([mapping]), ok([]), ok([mapping]), ok({}, 204)],
    async (calls) => {
      const r = await deploy(deployContext(options))
      expect(r.success).toBe(true)
      expect((await healthCheck(healthContext(options))).healthy).toBe(true)
      expect((await driftDetect(driftContext(options))).hasDrift).toBe(true)
      expect((await rollback(rollbackContext(r.rollbackData))).success).toBe(true)
      expect(writeCalls(calls).map((c) => c.method)).toEqual(['POST', 'DELETE'])
      expect(calls[6].url.includes('deleteTargetGroup=false')).toBe(true)
    },
  )
})
it('refuses to replace active mappings or use an assigned group', async () => {
  await withFetch([ok([{ ...mapping, status: 'ACTIVE' }]), ok([]), ok({ id: '00gSRC' })], async (calls) => {
    expect((await deploy(deployContext(options))).success).toBe(false)
    expect((await deploy(deployContext(options))).success).toBe(false)
    expect(writeCalls(calls)).toHaveLength(0)
  })
})
