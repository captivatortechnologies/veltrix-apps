import test from 'node:test'
import assert from 'node:assert/strict'
import { listTargets, runHandler } from '../src/lib/sandbox-api.mjs'

test('sandbox target discovery and selection use the sandbox route', async t => {
  const profile = { url: 'https://tenant.example/', apiKey: 'fixture' }
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push([opts.method, url.pathname, opts.body && JSON.parse(opts.body)])
    return new Response('[]')
  })
  await listTargets(profile, 'dev')
  await runHandler(profile, 'dev', 'groups', 'healthCheck', 'qa')
  await runHandler(profile, 'dev', 'groups', 'driftDetect', 'qa')
  await runHandler(profile, 'dev', 'groups', 'validate')
  await assert.rejects(runHandler(profile, 'dev', 'groups', 'validate', 'qa'), /--target/)
  assert.deepEqual(calls, [
    ['GET', '/api/sandboxes/dev/targets', undefined],
    ['POST', '/api/sandboxes/dev/run', { configTypeId: 'groups', handler: 'healthCheck', componentId: 'qa' }],
    ['POST', '/api/sandboxes/dev/run', { configTypeId: 'groups', handler: 'driftDetect', componentId: 'qa' }],
    ['POST', '/api/sandboxes/dev/run', { configTypeId: 'groups', handler: 'validate' }],
  ])
})
