import testConnection from '../../handlers/testConnection'
import { getSchema } from '../../config-types/profile-schemas/deploy'
import { buildOktaClient, OktaClient } from '../okta'
import { BASE_URL, ORG_HOST, API_TOKEN, ok, credential, withFetch } from './fakeOkta'

describe('Okta onboarding and schema lookup', () => {
  const access = (domain = ORG_HOST, expires = Date.now() + 60000) =>
    credential({ apiToken: 'okta-oauth:' + domain + ':' + expires + ':qa-access' })

  it('sends a scoped bearer for OAuth and preserves API token connections', async () => {
    await withFetch([ok({}), ok({})], async (calls) => {
      for (const auth of [access(), credential()]) {
        const built = buildOktaClient(ORG_HOST, auth, {})
        if ('error' in built) throw Error(built.error)
        await built.client.request('GET', '/org')
      }
      expect(calls[0].authorization).toBe('Bearer qa-access')
      expect(calls[1].authorization).toBe('SSWS ' + API_TOKEN)
    })
  })

  it('shows OAuth-specific recovery guidance when organization access is denied', async () => {
    await withFetch([ok({}, 403)], async () => {
      const result = await testConnection({
        appId: 'okta-identity',
        customerId: 'tenant',
        endpoint: BASE_URL,
        credential: access(),
        settings: {},
        component: null,
        connectivity: null,
      })
      expect(result.ok).toBe(false)
      expect(result.message.includes('okta.orgs.read')).toBe(true)
      expect(JSON.stringify(result).includes('qa-access')).toBe(false)
    })
  })

  it('refuses expired, unbound, and cross-org OAuth credentials before sending', () => {
    for (const auth of [
      access(ORG_HOST, 1),
      access('other.okta.com'),
      credential({ apiToken: 'Bearer raw' }),
    ]) {
      expect('error' in buildOktaClient(ORG_HOST, auth, {})).toBe(true)
    }
  })

  const client = new OktaClient({ baseUrl: BASE_URL, token: API_TOKEN, timeoutMs: 5000 })
  it('resolves a user type to the schema ID used for rollback', async () => {
    const path = '/meta/schemas/user/oscTest'
    const type = { id: 'otyTest', _links: { schema: { href: BASE_URL + '/api/v1' + path } } }
    await withFetch([ok(type), ok({ definitions: {} })], async (calls) => {
      const schema = await getSchema(client, 'user', 'otyTest')
      expect(schema?.resolvedSchemaId).toBe('oscTest')
      expect(calls[0].path).toBe('/meta/types/user/otyTest')
      expect(calls[1].path).toBe(path)
    })
  })

  it('rejects an unexpected link without forwarding the credential', async () => {
    const type = { id: 'otyTest', _links: { schema: { href: 'https://bad.invalid/api/v1/org' } } }
    await withFetch([ok(type)], async (calls) => {
      let rejected = false
      try {
        await getSchema(client, 'user', 'otyTest')
      } catch {
        rejected = true
      }
      expect(rejected).toBe(true)
      expect(calls).toHaveLength(1)
    })
  })
})
