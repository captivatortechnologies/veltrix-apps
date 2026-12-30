import { rejects } from 'node:assert/strict'
import { OktaClient, oktaErrorMessage } from '../okta'
import healthCheck from '../../config-types/groups/healthCheck'
import options from '../../config-types/lib/oktaOptions'
import testConnection from '../../handlers/testConnection'
import { API_TOKEN, BASE_URL, ORG_HOST, healthContext, ok, withFetch } from './fakeOkta'

const pick = (source: string, query = '') => options({
  component: { hostname: ORG_HOST }, credential: { apiToken: API_TOKEN }, settings: {}, source, query,
} as Parameters<typeof options>[0])

describe('Okta response contracts', () => {
  for (const [i, value] of ['<html>Sign in</html>', {}, [], { id: ' ' }, { id: 9 }].entries()) {
    it('rejects invalid organization response ' + i + ' for connectivity and health', async () => {
      await withFetch([ok(value), ok(value)], async calls => {
        const ctx = healthContext({ sections: [] })
        expect((await testConnection({ ...ctx, endpoint: BASE_URL })).ok).toBe(false)
        const result = await healthCheck(ctx)
        expect(result.healthy).toBe(false)
        expect(result.score).toBe(0)
        expect(result.checks[0].message).toMatch(/invalid organization/)
        expect(calls.map(c => c.path)).toEqual(['/org', '/org'])
      })
    })
  }

  it('warns about partial state after a rate limit', () => {
    const message = oktaErrorMessage({ status: 429, ok: false, body: '', nextUrl: null })
    expect(message).toMatch(/429.*check live state/)
  })

  it('retries a 429 once and checks the second payload', async () => {
    const retry = { status: 429, headers: { 'X-Rate-Limit-Reset': '1' } }
    await withFetch([retry, ok([])], async calls => {
      const client = new OktaClient({ baseUrl: BASE_URL, token: API_TOKEN, timeoutMs: 5000 })
      expect((await client.request('GET', '/org')).ok).toBe(false)
      expect(calls).toHaveLength(2)
    })
  })
  it('keeps a legitimate empty selection distinct from failed reads', async () => {
    await withFetch([ok([]), ok({ 'resource-sets': [] }), ok({}), ok('<html>login</html>'), ok([null])], async () => {
      expect(await pick('users')).toEqual([])
      expect(await pick('resourceSets')).toEqual([])
      await rejects(() => pick('resourceSets'), /Invalid Okta options/)
      await rejects(() => pick('apps'), /Invalid Okta options/)
      await rejects(() => pick('groups'), /Invalid Okta options/)
    })
  })
  it('offers org-bound URLs for resource sets and principal bindings',async()=>{
    const group = { id:'00gqa', type:'OKTA_GROUP', profile:{ name:'Finance' } }
    await withFetch([ok([group]),ok([{id:'0oaapp',label:'Reports'}]),ok([group]),ok([{id:'00uqa',profile:{firstName:'QA'}}])],async()=>{
      expect((await pick('resourceUrls','/')).map(o=>o.value)).toEqual(['https://'+ORG_HOST+'/api/v1/groups/00gqa','https://'+ORG_HOST+'/api/v1/apps/0oaapp'])
      expect((await pick('principalUrls','@')).map(o=>o.value)).toEqual(['https://'+ORG_HOST+'/api/v1/groups/00gqa','https://'+ORG_HOST+'/api/v1/users/00uqa'])
    })
  })
  it('excludes bookmarks from OAuth client policy targets',async()=>{
    await withFetch([ok([{id:'app1',signOnMode:'BOOKMARK'},{id:'app2',signOnMode:'OPENID_CONNECT'}])],async()=>{
      expect((await pick('oauthClients')).map(o=>o.value)).toEqual(['ALL_CLIENTS','app2'])
    })
  })

  it('filters read-only groups and sends a bounded query', async () => {
    const profile = { name: 'Design' }
    await withFetch([ok([{ id: '1', type: 'APP_GROUP', profile }, { id: '2', type: 'OKTA_GROUP', profile }])], async calls => {
      expect(await pick('groups', ' Design ')).toEqual([{ value: '2', label: 'Design', description: '2' }])
      expect(calls[0].query).toEqual({ q: 'Design', limit: '50' })
    })
  })
  it('uses the label for local filtering and skips unsupported sources', async () => {
    await withFetch([ok([{ id: '1', name: 'Remote' }, { id: '2', name: 'Office' }])], async calls => {
      expect(await pick('unknown')).toEqual([])
      expect(await pick('zones', 'OFFICE')).toEqual([{ value: '2', label: 'Office', description: '2' }])
      expect(calls).toHaveLength(1)
    })
  })
})
