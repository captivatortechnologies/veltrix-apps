import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agentExclusionsPath, buildAgentExclusionBody, findAgentExclusion } from '../deploy'
import type { TenableClient } from '../../../lib/tenable'

test('agent exclusions resolve one exact match under the selected scanner', async () => {
  const row = { id: 7, name: 'weekend' }
  const exclusions = [row]
  const client = {
    async request(method: string, path: string) {
      assert.equal(method, 'GET')
      assert.equal(path, '/scanners/17/agents/exclusions')
      return { status: 200, ok: true, body: JSON.stringify({ exclusions }) }
    },
  } as TenableClient
  assert.deepEqual(await findAgentExclusion(client, '17', 'weekend'), row)
  assert.equal(await findAgentExclusion(client, '17', 'other'), null)
  exclusions.push({ ...row, id: 8 })
  await assert.rejects(findAgentExclusion(client, '17', 'weekend'), /Ambiguous/)
  assert.throws(() => agentExclusionsPath('17/other'), /scanner ID/)
})

test('agent exclusions preserve the schedule and refuse to broaden legacy member targets', () => {
  const spec = {
    sectionName: 'test',
    name: 'weekend',
    scannerId: '1',
    enabled: false,
    members: '',
    starttime: '2027-01-01 02:00:00',
    endtime: '2027-01-01 04:00:00',
  }
  assert.deepEqual(buildAgentExclusionBody(spec), {
    name: spec.name,
    description: '',
    schedule: {
      enabled: false,
      starttime: spec.starttime,
      endtime: spec.endtime,
      timezone: 'Etc/UTC',
      rrules: { freq: 'ONETIME', interval: 1 },
    },
  })
  assert.throws(() => buildAgentExclusionBody({ ...spec, members: '192.0.2.5' }), /members/)
})
