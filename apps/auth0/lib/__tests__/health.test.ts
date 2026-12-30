import { test } from 'node:test'
import assert from 'node:assert/strict'
import check0 from '../../config-types/actions/healthCheck'
import check1 from '../../config-types/attack-protection/healthCheck'
import check2 from '../../config-types/branding/healthCheck'
import check3 from '../../config-types/client-grants/healthCheck'
import check4 from '../../config-types/clients/healthCheck'
import check5 from '../../config-types/connections/healthCheck'
import check6 from '../../config-types/custom-domains/healthCheck'
import check7 from '../../config-types/email-provider/healthCheck'
import check8 from '../../config-types/email-templates/healthCheck'
import check9 from '../../config-types/log-streams/healthCheck'
import check10 from '../../config-types/mfa-factors/healthCheck'
import check11 from '../../config-types/organizations/healthCheck'
import check12 from '../../config-types/resource-servers/healthCheck'
import check13 from '../../config-types/roles/healthCheck'
import check14 from '../../config-types/tenant-settings/healthCheck'

const checks = {
  'actions': check0,
  'attack-protection': check1,
  'branding': check2,
  'client-grants': check3,
  'clients': check4,
  'connections': check5,
  'custom-domains': check6,
  'email-provider': check7,
  'email-templates': check8,
  'log-streams': check9,
  'mfa-factors': check10,
  'organizations': check11,
  'resource-servers': check12,
  'roles': check13,
  'tenant-settings': check14,
}

for (const [type, check] of Object.entries(checks)) {
  test(type + ' distinguishes missing permission, rate limiting and valid responses', async t => {
    let status = 403
    t.mock.method(globalThis, 'fetch', async (url: string) =>
      url.endsWith('/oauth/token') ? Response.json({ access_token: 'offline' }) : Response.json({}, { status }))
    const ctx = {
      component: { hostname: 'test.example.invalid' },
      credential: { username: 'fixture', apiToken: 'fake' },
    } as unknown as Parameters<typeof check>[0]
    for (status of [401, 403, 429, 503]) assert.equal((await check(ctx)).healthy, false, String(status))
    status = 200
    assert.equal((await check(ctx)).healthy, true)
    status = 404
    assert.equal((await check(ctx)).healthy, ['email-provider', 'email-templates'].includes(type))
  })
}
