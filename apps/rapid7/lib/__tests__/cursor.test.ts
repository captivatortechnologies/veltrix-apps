import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InsightIDRClient } from '../insightidr'

const client = () =>
  new InsightIDRClient({
    baseUrl: 'https://vendor.invalid',
    credential: { apiKey: 'fixture' },
    timeoutMs: 2000,
  })
test('honor the position cursor across empty pages and stop on null', async () => {
  const api = client()
  let count = 0
  api.request = async (_method, _path, opts) => {
    assert.equal(opts?.query?.size, 100)
    assert.equal(opts?.query?.position, count ? 'next' : undefined)
    return {
      ok: true,
      status: 200,
      body: JSON.stringify(count++ ? { data: [1], position: null } : { data: [], position: 'next' }),
    }
  }
  assert.deepEqual((await api.getAll('/idr/v1/rules')).items, [1])
})
test('an invalid envelope or repeating cursor cannot produce a clean inventory', async () => {
  for (const page of [{}, { data: null }, { data: [], position: 3 }, { data: [{}], position: 'same' }]) {
    const api = client()
    api.request = async () => ({ ok: true, status: 200, body: JSON.stringify(page) })
    await assert.rejects(api.getAll('/idr/v1/rules'), /Invalid/)
  }
})
