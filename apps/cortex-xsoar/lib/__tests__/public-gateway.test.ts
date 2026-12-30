import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { CredentialRef } from '@veltrixsecops/app-sdk'
import { buildXsoarClient } from '../xsoar'
import { searchAllJobs, searchJobByName } from '../../config-types/xsoar-jobs/deploy'
import { listLists } from '../../config-types/xsoar-lists/deploy'

function client(settings: Record<string, unknown>) {
  const built = buildXsoarClient('tenant.invalid', { apiToken: 'offline' } as CredentialRef, settings)
  if ('error' in built) throw Error(built.error)
  return built.client
}
test('use documented public paths, follow 50-row pages and preserve explicit and legacy roots', async () => {
  const orig = globalThis.fetch
  const paths: string[] = []
  try {
    globalThis.fetch = async (url, opts) => {
      paths.push(new URL(String(url)).pathname)
      if (String(url).endsWith('/jobs/search')) {
        const { size, page } = JSON.parse(String(opts?.body))
        assert.equal(size, 50)
        assert.equal(new Headers(opts?.headers).get('x-xdr-auth-id'), '23')
        return Response.json({
          total: 51,
          data: Array.from({ length: page ? 1 : 50 }, (_, i) => ({
            id: String(i + page * 50),
            name: 'job' + (i + page * 50),
          })),
        })
      }
      return Response.json([])
    }
    const api = client({ auth_id: '23' })
    assert.equal((await searchAllJobs(api)).length, 51)
    await listLists(api)
    await api.request('GET', '/incidentfields')
    await api.request('POST', '/settings/integration/search')
    await api.request('POST', '/classifier/search')
    await listLists(client({}))
    await listLists(client({ auth_id: '23', api_base_path: 'proxy' }))
    assert.deepEqual(paths, [
      '/xsoar/public/v1/jobs/search',
      '/xsoar/public/v1/jobs/search',
      '/xsoar/public/v1/lists',
      '/xsoar/public/v1/incidentfields',
      '/xsoar/public/v1/settings/integration/search',
      '/xsoar/classifier/search',
      '/lists',
      '/proxy/lists',
    ])
  } finally {
    globalThis.fetch = orig
  }
})
test('reject incomplete jobs, ambiguous IDs and invalid list replies', async () => {
  const orig = globalThis.fetch
  try {
    const api = client({ auth_id: 23 })
    for (const body of [
      {},
      { total: 1, data: [] },
      {
        total: 2,
        data: [
          { name: 'x', id: '1' },
          { name: 'x', id: '2' },
        ],
      },
    ]) {
      globalThis.fetch = async () => Response.json(body)
      await assert.rejects(searchAllJobs(api))
      await assert.rejects(listLists(api))
      assert.equal(await searchJobByName(api, 'x'), null)
    }
  } finally {
    globalThis.fetch = orig
  }
})
