// OKTA_TEST_ORG must be an Okta Integrator org. No shared admin settings are modified.
// Supply OKTA_TEST_TOKEN_FILE outside the repo. Never emit the credential or vendor payloads.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { prepareRunners } from './vendor-runners.mjs'

const org = process.env.OKTA_TEST_ORG ?? ''
assert.match(org, /^https:\/\/integrator-\d+\.okta\.com$/)
const hostname = new URL(org).hostname
const token = readFileSync(process.env.OKTA_TEST_TOKEN_FILE, 'utf8').trim()
if (!/^[a-zA-Z0-9_-]{20,200}$/.test(token)) throw Error('Expected a single API token')
const temp = mkdtempSync(join(tmpdir(), 'vx-okta-'))
const dir = resolve('apps/okta-identity')
const req = createRequire(import.meta.url)
const bundle = { bundle: true, platform: 'node', format: 'cjs' }
const credential = { apiToken: token }
const component = { id: 'sandbox', hostname, type: ['okta-org'] }
let phase = 'connection'
try {
  await build({
    ...bundle,
    entryPoints: ['lib/okta.ts', 'handlers/testConnection.ts'].map((p) => join(dir, p)),
    outdir: temp,
  })
  const { client } = req(join(temp, 'lib/okta.js')).buildOktaClient(hostname, credential, {})
  const connection = await req(join(temp, 'handlers/testConnection.js')).default({
    endpoint: org,
    credential,
    component,
    settings: {},
  })
  assert.ok(connection.ok)
  const orgData = await client.request('GET', '/org')
  assert.ok(orgData.ok && JSON.parse(orgData.body).subdomain === hostname.split('.')[0])
  console.log('Okta connection verified')
  if (process.argv.includes('--reads')) {
    const cases = {
      apps: '/apps',
      authenticators: '/authenticators',
      'authorization-servers': '/authorizationServers',
      'auth-server-claims': '/authorizationServers/default/claims',
      'auth-server-scopes': '/authorizationServers/default/scopes',
      'auth-server-policies': '/authorizationServers/default/policies',
      'behavior-rules': '/behaviors',
      brands: '/brands',
      captcha: '/captchas',
      'device-assurance-policies': '/device-assurances',
      'custom-domains': '/domains',
      'email-domains': '/email-domains',
      'event-hooks': '/eventHooks',
      features: '/features',
      groups: '/groups?filter=type%20eq%20%22OKTA_GROUP%22',
      'group-rules': '/groups/rules',
      'resource-sets': '/iam/resource-sets',
      'custom-admin-roles': '/iam/roles',
      idps: '/idps',
      'inline-hooks': '/inlineHooks',
      'log-streams': '/logStreams',
      'profile-mappings': '/mappings',
      'profile-schemas': '/meta/schemas/user/default',
      'linked-objects': '/meta/schemas/user/linkedObjects',
      'user-types': '/meta/types/user',
      policies: '/policies?type=OKTA_SIGN_ON',
      'rate-limit-settings': '/rate-limit-settings/admin-notifications',
      'sms-templates': '/templates/sms',
      'threat-insight': '/threats/configuration',
      'trusted-origins': '/trustedOrigins',
      users: '/users/me',
      'network-zones': '/zones',
    }
    const checks = []
    for (const [id, path] of Object.entries(cases)) {
      phase = 'read ' + id
      const r = await client.request('GET', path)
      let obj
      try {
        obj = JSON.parse(r.body)
      } catch {}
      const field = {
        'custom-domains': 'domains',
        'custom-admin-roles': 'roles',
        'resource-sets': 'resource-sets',
      }[id]
      const expected = field
        ? Array.isArray(obj?.[field])
        : ['users', 'profile-schemas', 'rate-limit-settings', 'threat-insight'].includes(id)
          ? !!obj && !Array.isArray(obj) && typeof obj === 'object'
          : Array.isArray(obj)
      const code = /^E\d+$/.test(obj?.errorCode) ? obj.errorCode : undefined
      checks.push({ id, path, status: r.status, ok: r.ok && expected, code })
      console.log(id, r.status, expected ? 'validated' : (code ?? 'check schema'))
      if (r.status === 429 || r.status === 401) break
      await delay(170)
    }
    for (const [id, collection, key, sub] of [
      ['resource-set-bindings', '/iam/resource-sets', 'resource-sets', 'bindings'],
      ['app-group-assignments', '/apps', null, 'groups'],
    ]) {
      phase = 'read ' + id
      const p = await client.request('GET', collection)
      const list = JSON.parse(p.body)
      const target = (key ? list[key] : list)?.[0]?.id
      if (!p.ok || !target || !/^[a-zA-Z0-9_-]+$/.test(target)) continue
      const response = await client.request('GET', collection + '/' + target + '/' + sub)
      const obj = JSON.parse(response.body)
      const ok = response.ok && Array.isArray(key ? obj.roles : obj)
      console.log(id, response.status, ok ? 'collection validated' : 'check schema')
      checks.push({
        id,
        path: collection + '/{id}/' + sub,
        status: response.status,
        ok,
        collectionOnly: true,
      })
    }
    if (checks.length !== 34 || checks.some((c) => !c.ok)) process.exitCode = 1
    if (process.env.OKTA_REPORT)
      writeFileSync(
        process.env.OKTA_REPORT,
        JSON.stringify({ recorded: new Date(), connection: true, checks }, null, 2),
      )
  }
  if (process.argv.includes('--empty-group')) {
    phase = 'group setup'
    const handlers = ['deploy', 'validate', 'healthCheck', 'rollback', 'driftDetect']
    await build({
      ...bundle,
      entryPoints: handlers.map((h) => join(dir, 'config-types/groups', h + '.ts')),
      outdir: join(temp, 'groups'),
    })
    const check = await prepareRunners('okta-identity', { groups: {} }, dir, temp)
    const name = 'Veltrix-sandbox-' + randomUUID()
    const canvas = {
      canvasId: name,
      version: 1,
      sections: [
        {
          id: 'test',
          name: 'test',
          fields: { name, description: 'Disposable integration test', manageMembership: false },
        },
      ],
    }
    const ctx = { component, credential, settings: {}, canvas, deployedConfig: canvas }
    const run = (h, extra = {}) => req(join(temp, 'groups', h + '.js')).default({ ...ctx, ...extra })
    const groups = async () => {
      const page = await client.getAll('/groups?filter=type%20eq%20%22OKTA_GROUP%22')
      assert.ok(page.ok)
      return page.items.filter((g) => g.profile?.name === name)
    }
    assert.equal((await groups()).length, 0)
    assert.ok((await run('validate')).valid)
    phase = 'group deploy'
    const d = await run('deploy')
    const id = d.rollbackData?.createdIds?.[0]
    assert.ok(
      d.success &&
        /^00g[a-zA-Z0-9_-]+$/.test(id) &&
        d.rollbackData.previousState.length === 1 &&
        d.rollbackData.previousState[0].id === id &&
        !d.rollbackData.previousState[0].existed,
    )
    const path = '/groups/' + id
    const safeToRemove = async () => {
      const result = await client.request('GET', path)
      assert.ok(result.ok)
      const row = JSON.parse(result.body)
      assert.ok(row.id === id && row.profile.name === name && row.type === 'OKTA_GROUP')
      const members = await client.getAll(path + '/users?limit=200')
      assert.ok(members.ok && members.items.length === 0)
      const assignments = await client.getAll(path + '/apps')
      assert.ok(assignments.ok && assignments.items.length === 0)
      return row
    }
    let runners, driftRunners
    try {
      phase = 'group readback'
      assert.ok((await safeToRemove()).profile.description === canvas.sections[0].fields.description)
      for (let i = 0; i < 10 && !(await groups()).length; i++) await delay(600)
      phase = 'group health'
      assert.ok((await run('healthCheck')).healthy)
      const clean = await run('driftDetect')
      assert.ok(clean.checked !== false && !clean.hasDrift)
      phase = 'edition runners'
      runners = await check('groups', ctx)
      phase = 'update disposable group'
      assert.equal(d.rollbackData.resourceIds.test, id)
      const revision = structuredClone(canvas)
      revision.version = 2
      revision.sections[0].fields.description = 'Disposable integration test revision'
      const update = await run('deploy', {
        canvas: revision,
        platform: { getLatestDeployment: async () => ({ rollbackData: d.rollbackData }) },
      })
      assert.ok(update.success && update.rollbackData.previousState.length === 1)
      const prior = update.rollbackData.previousState[0]
      assert.ok(prior.existed && prior.id === id && prior.prior.name === name)
      assert.equal((await safeToRemove()).profile.description, revision.sections[0].fields.description)
      phase = 'restore prior profile'
      const restore = await run('rollback', { rollbackData: update.rollbackData })
      assert.ok(restore.success)
      assert.equal((await safeToRemove()).profile.description, canvas.sections[0].fields.description)
      phase = 'description update'
      const other = await client.request('PUT', path, {
        body: { profile: { name, description: 'Change to detect' } },
      })
      assert.ok(other.ok)
      for (let i = 0; i < 10 && (await groups())[0]?.profile.description !== 'Change to detect'; i++)
        await delay(600)
      const drift = await run('driftDetect')
      assert.ok(
        drift.checked !== false &&
          drift.hasDrift &&
          drift.diffs.some((x) => x.field.endsWith('.description')),
      )
      phase = 'edition drift checks'
      driftRunners = await check('groups', ctx, true)
    } finally {
      const lastPhase = phase
      phase = 'group cleanup'
      await safeToRemove()
      const rolledBack = await run('rollback', { rollbackData: d.rollbackData })
      if (!rolledBack.success) {
        await safeToRemove()
        assert.ok((await client.request('DELETE', path)).ok)
      }
      assert.equal((await client.request('GET', path)).status, 404)
      for (let i = 0; i < 10 && (await groups()).length; i++) await delay(600)
      assert.equal((await groups()).length, 0)
      console.log('Empty group removal verified')
      assert.ok(rolledBack.success)
      phase = lastPhase
    }
    const results = [
      {
        id: 'okta-identity/groups',
        ok: true,
        runners,
        driftRunners,
        steps: [
          'Validate',
          'Deploy',
          'Read back',
          'Health',
          'Verify clean',
          'Update existing group by ID',
          'Restore prior profile',
          'Verify no members or app assignments',
          'Detect change',
          'Roll back',
          'Verify removal',
        ],
      },
    ]
    console.log('Group passed', Object.keys(runners))
    if (process.env.OKTA_RESULTS)
      writeFileSync(
        process.env.OKTA_RESULTS,
        JSON.stringify(
          { recorded: new Date(), version: 'Okta Integrator Management API v1', results },
          null,
          2,
        ),
      )
  }
} catch (err) {
  console.error(
    'Okta failed during',
    phase,
    err.code ?? err.name,
    err.stack?.match(/check-okta-sandbox.mjs:\d+/)?.[0],
  )
  process.exitCode = 1
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 })
}
