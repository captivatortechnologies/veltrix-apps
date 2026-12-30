import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BarracudaWaasClient, readBarracudaSettings } from '../barracudaWaf'

test('WaaS authenticates on the v4 form endpoint and reuses the session', async () => {
  const original = globalThis.fetch
  const calls: string[] = []
  const settings = readBarracudaSettings({ base_url: 'vendor.invalid', account_id: '12' })
  assert.equal(settings.baseUrl, 'https://vendor.invalid/v4/waasapi')
  assert.equal(
    readBarracudaSettings({ base_url: 'https://vendor.invalid/proxy/' }).baseUrl,
    'https://vendor.invalid/proxy',
  )
  const client = new BarracudaWaasClient({
    ...settings,
    cred: { email: 'fixture+email@example.org', password: 'fake & only' },
  })
  globalThis.fetch = async (url, init) => {
    calls.push(String(url))
    if (calls.length === 1) {
      assert.equal(String(url), 'https://vendor.invalid/v4/waasapi/api_login')
      assert.equal(init?.method, 'POST')
      assert.equal(new Headers(init?.headers).get('Content-Type'), 'application/x-www-form-urlencoded')
      assert.deepEqual(Object.fromEntries(new URLSearchParams(String(init?.body))), {
        email: 'fixture+email@example.org',
        password: 'fake & only',
        account_id: '12',
      })
      return Response.json({ key: 'fixture' })
    }
    assert.equal(new Headers(init?.headers).get('auth-api'), 'fixture')
    return Response.json({ results: [] })
  }
  try {
    for (let i = 0; i < 2; i++) assert.equal((await client.request('GET', '/applications/')).ok, true)
    assert.equal(calls.length, 3)
  } finally {
    globalThis.fetch = original
  }
})
