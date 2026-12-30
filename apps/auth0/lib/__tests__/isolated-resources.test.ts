import { test } from 'node:test'
import assert from 'node:assert/strict'
import { auth0Fetch } from '../auth0Api'
import deployAction from '../../config-types/actions/deploy'
import undoAction from '../../config-types/actions/rollback'
import deployDomain from '../../config-types/custom-domains/deploy'
import undoDomain from '../../config-types/custom-domains/rollback'
import deployGrant from '../../config-types/client-grants/deploy'
import driftGrant from '../../config-types/client-grants/driftDetect'

const input = (fields: Record<string, unknown>) => ({
  component: { hostname: 'tenant.example.invalid' },
  credential: { username: 'local', apiToken: 'fixture' },
  canvas: { items: [{ fields }] },
}) as unknown as Parameters<typeof deployAction>[0]
const token = () => Response.json({ access_token: 'fake' })

test('unbound draft never publishes or writes a trigger, even on rollback', async t => {
  const writes: string[] = []
  const bindings = [{ action: { id: 'another-action' } }]
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname
    if (path === '/oauth/token') return token()
    if (init.method === 'GET') {
      if (path.endsWith('/bindings')) return Response.json({ bindings })
      return Response.json({ actions: [] })
    }
    writes.push(init.method + ' ' + path)
    return Response.json({ id: 'new-action' })
  })
  const ctx = input({ name: 'new', code: 'exports.onExecutePostLogin = async () => {}',
    trigger_id: 'post-login', trigger_binding_enabled: false, deploy_after_update: false })
  const result = await deployAction(ctx)
  assert.equal(result.success, true)
  const rollback = { ...ctx, rollbackData: result.rollbackData } as unknown as Parameters<typeof undoAction>[0]
  bindings.push({ action: { id: 'new-action' } })
  assert.equal((await undoAction(rollback)).success, false)
  bindings.pop()
  assert.equal((await undoAction(rollback)).success, true)
  assert.deepEqual(writes, ['POST /api/v2/actions/actions', 'DELETE /api/v2/actions/actions/new-action'])
})

test('uses custom_domain_id and refuses to remove a default, verified or different domain', async t => {
  const domain = { custom_domain_id: 'cd_12345678', domain: 'isolated.example.invalid',
    status: 'pending_verification', primary: false, is_default: false }
  let current = domain
  const removed: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/oauth/token')) return token()
    if (init.method === 'GET') return Response.json(url.endsWith('/custom-domains') ? [] : current)
    if (init.method === 'DELETE') removed.push(new URL(url).pathname)
    return Response.json(domain)
  })
  const ctx = input({ domain: domain.domain, type: 'auth0_managed_certs' })
  const result = await deployDomain(ctx)
  assert.equal(result.success, true)
  const rollback = { ...ctx, rollbackData: result.rollbackData } as unknown as Parameters<typeof undoDomain>[0]
  for (const change of [{ is_default: true }, { primary: true }, { status: 'ready' }, { domain: 'other.invalid' }]) {
    current = { ...domain, ...change }
    assert.equal((await undoDomain(rollback)).success, false)
  }
  current = domain
  assert.equal((await undoDomain(rollback)).success, true)
  assert.deepEqual(removed, ['/api/v2/custom-domains/cd_12345678'])
})

test('machine grants never select user grants for the same client and API', async t => {
  const fields = { client_id: 'client', audience: 'https://api.example.invalid', scope: ['read:qa'] }
  const grants = [{ ...fields, subject_type: 'user', id: 'user-grant' }]
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/oauth/token')) return token()
    if (init.method === 'GET') {
      assert.equal(new URL(url).searchParams.has('subject_type'), false)
      return Response.json(grants)
    }
    assert.equal(init.method, 'POST')
    const body = JSON.parse(String(init.body))
    assert.equal(body.subject_type, 'client')
    const grant = { ...body, id: 'cgr_12345678' }
    grants.push(grant)
    return Response.json(grant)
  })
  const ctx = input(fields)
  assert.equal((await deployGrant(ctx)).success, true)
  assert.equal(grants.length, 2)
  grants[1].scope = []
  const d = await driftGrant(ctx as unknown as Parameters<typeof driftGrant>[0])
  assert.equal(d.hasDrift, true)
  assert.ok(d.diffs[0].field.endsWith('.scope'))
})

test('a throttled read retries within budget and writes never replay', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return calls === 2 ? Response.json([]) : new Response(null, { status: 429, headers: { 'retry-after': '0' } })
  })
  const url = 'https://tenant.example.invalid/api/v2/actions/actions'
  assert.equal((await auth0Fetch(url)).status, 200)
  assert.equal((await auth0Fetch(url, { method: 'DELETE' })).status, 429)
  assert.equal(calls, 3)
})
