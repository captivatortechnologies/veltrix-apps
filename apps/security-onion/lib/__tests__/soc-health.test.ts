import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CredentialRef } from '@veltrixsecops/app-sdk'
import { probeSoc, isSocLogin } from '../soConsole'
test('SOC health refuses errors, redirects and unrelated HTML', () => {
  const body = '<title>Security Onion</title>'
  assert.ok(isSocLogin({ status: 200, ok: true, body }))
  for (const status of [301, 401, 403, 404, 429, 503]) assert.ok(!isSocLogin({ status, ok: false, body }))
  assert.ok(!isSocLogin({ status: 200, ok: true, body: '<title>gateway</title>' }))
})
test('Connect accepts only authenticated grid information over HTTPS', async () => {
  const original = globalThis.fetch
  const probe = () =>
    probeSoc(
      'https://example.invalid',
      { apiToken: 'fixture' } as CredentialRef,
      { soc_connect_api: true },
      2000,
    )
  try {
    for (const [status, value, ok] of [
      [401, {}, false],
      [200, {}, false],
      [200, { version: '2.4' }, true],
    ] as const) {
      globalThis.fetch = async (url, init) => {
        assert.equal(String(url), 'https://example.invalid/connect/info/')
        assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fixture')
        assert.equal(init?.redirect, 'error')
        return Response.json(value, { status })
      }
      assert.equal((await probe()).ok, ok)
    }
  } finally {
    globalThis.fetch = original
  }
})
