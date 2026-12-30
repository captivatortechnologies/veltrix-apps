import { getCurrentMemberIds } from '../../config-types/groups/deploy'
import testConnection from '../../handlers/testConnection'
import { OktaClient, buildOktaClient } from '../okta'
import { BASE_URL, API_BASE, API_TOKEN, ok, withFetch, notFound } from './fakeOkta'

const client = new OktaClient({ baseUrl: BASE_URL, token: API_TOKEN, timeoutMs: 5000 })
const users = API_BASE + '/groups/00gTeam/users'
const first = (next: string) => ({
  ...ok(Array.from({ length: 200 }, (_, i) => ({ id: 'u' + i }))),
  headers: { link: '<' + next + '>; rel="next"' },
})

describe('Okta collection safeguards', () => {
  it('keeps members beyond the first 200 for deployment and restoration', async () => {
    await withFetch([first(users + '?after=u199'), ok([{ id: 'u200' }])], async (calls) => {
      const result = await getCurrentMemberIds(client, '00gTeam')
      expect(result).toHaveLength(201)
      expect(result?.[200]).toBe('u200')
      expect(calls[1].query.after).toBe('u199')
    })
  })
  for (const next of [
    'https://other.invalid/api/v1/groups/00gTeam/users',
    API_BASE + '/users',
    users + '?limit=200',
  ]) {
    it('rejects a repeated or unrelated next link ' + next, async () => {
      await withFetch([first(next)], async (calls) => {
        let rejected = false
        try {
          await getCurrentMemberIds(client, '00gTeam')
        } catch {
          rejected = true
        }
        expect(rejected).toBe(true)
        expect(calls).toHaveLength(1)
      })
    })
  }
  for (const [i, page] of [notFound(), ok({}), ok([{}]), ok([{ id: 'u199' }])].entries()) {
    it('rejects a partial or ambiguous membership page ' + i, async () => {
      await withFetch([first(users + '?after=u199'), page], async () => {
        let rejected = false
        try {
          await getCurrentMemberIds(client, '00gTeam')
        } catch {
          rejected = true
        }
        expect(rejected).toBe(true)
      })
    })
  }
  it('rejects a non-HTTPS endpoint', () => {
    expect('error' in buildOktaClient('http://org.invalid', { apiToken: API_TOKEN } as any, {})).toBe(true)
  })
  it('does not accept a successful HTML login page as an org', async () => {
    await withFetch([ok('<html/>'), ok({ id: '00oTest' })], async () => {
      const ctx = { endpoint: BASE_URL, credential: { apiToken: API_TOKEN }, settings: {} } as any
      expect((await testConnection(ctx)).ok).toBe(false)
      expect((await testConnection(ctx)).ok).toBe(true)
    })
  })
})
