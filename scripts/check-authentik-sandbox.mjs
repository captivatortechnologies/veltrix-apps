import { execFileSync } from 'node:child_process'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'

const image =
  'ghcr.io/goauthentik/server@sha256:14657b22a2a406c7f33bf4884c6bef5ae69ac328fd9e8df183adccd9b28f1c9d'
const postgres = 'postgres@sha256:20edbde7749f822887a1a022ad526fde0a47d6b2be9a8364433605cf65099416'
const temp = mkdtempSync(join(tmpdir(), 'vx-authentik-'))
const dir = resolve('apps/authentik')
const req = createRequire(import.meta.url)
const secret = () => randomBytes(24).toString('hex')
const token = secret(),
  password = secret()
const env = {
  POSTGRES_USER: 'authentik',
  POSTGRES_DB: 'authentik',
  POSTGRES_PASSWORD: password,
  AUTHENTIK_WEB__BASE_URL: 'https://127.0.0.1:9443',
  AUTHENTIK_WEB__WORKERS: '2',
  AUTHENTIK_POSTGRESQL__HOST: 'db',
  AUTHENTIK_POSTGRESQL__PASSWORD: password,
  AUTHENTIK_SECRET_KEY: secret(),
  AUTHENTIK_BOOTSTRAP_TOKEN: token,
  AUTHENTIK_BOOTSTRAP_PASSWORD: secret(),
  AUTHENTIK_DISABLE_UPDATE_CHECK: 'true',
  AUTHENTIK_DISABLE_STARTUP_ANALYTICS: 'true',
  AUTHENTIK_ERROR_REPORTING__ENABLED: 'false',
}
const docker = (...args) =>
  execFileSync('docker', args, {
    env: { ...process.env, ...env },
    windowsHide: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
const containers = []
let network,
  phase = 'setup'
const start = (...args) => {
  const id = docker('run', '-d', '--network', network, ...args)
  assert.match(id, /^[0-9a-f]{64}$/)
  containers.unshift(id)
  return id
}
try {
  network = docker(
    'network',
    'create',
    '--opt',
    'com.docker.network.bridge.enable_ip_masquerade=false',
    'vx-authentik-' + randomUUID(),
  )
  const vars = (prefix) =>
    Object.keys(env)
      .filter((k) => k.startsWith(prefix))
      .flatMap((k) => ['-e', k])
  const db = start(
    '--network-alias',
    'db',
    '--tmpfs',
    '/var/lib/postgresql/data',
    ...vars('POSTGRES_'),
    postgres,
    '-c',
    'fsync=off',
    '-c',
    'synchronous_commit=off',
  )
  for (let i = 0; i < 40; i++) {
    try {
      docker('exec', db, 'pg_isready', '-U', 'authentik', '-h', '127.0.0.1')
      break
    } catch {
      await delay(1000)
    }
  }
  phase = 'startup'
  const server = start(
    '--restart',
    'on-failure:2',
    '-p',
    '127.0.0.1::9443',
    ...vars('AUTHENTIK_'),
    image,
    'server',
  )
  start(...vars('AUTHENTIK_'), image, 'worker')
  const endpoint = docker('port', server, '9443/tcp')
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/)
  const component = {
    id: 'sandbox',
    hostname: '127.0.0.1',
    port: endpoint.split(':')[1],
    type: ['authentik-server'],
  }
  const base = 'https://' + endpoint + '/api/v3/'
  const bundle = { bundle: true, platform: 'node', format: 'cjs' }
  await build({ ...bundle, entryPoints: [join(dir, 'lib/authentikApi.ts')], outdir: temp })
  const { getJson, listAll } = req(join(temp, 'authentikApi.js'))
  phase = 'bootstrap'
  let flows
  for (let i = 0; i < 750; i++) {
    if (i % 10 === 0 && docker('inspect', '--format', '{{.State.Status}}', server) === 'exited') {
      throw Error('server exited')
    }
    try {
      flows = (await getJson(base + 'flows/instances/', token, { timeoutMs: 3000 })).results
      if (
        flows.some((x) => x.designation === 'authorization') &&
        flows.some((x) => x.designation === 'invalidation')
      )
        break
    } catch {}
    await delay(1200)
  }
  assert.ok(
    flows?.some((x) => x.designation === 'authorization') &&
      flows.some((x) => x.designation === 'invalidation'),
    'No default flows',
  )
  const refs = {
    authorization_flow: flows.find((x) => x.designation === 'authorization').pk,
    invalidation_flow: flows.find((x) => x.designation === 'invalidation').pk,
  }
  const cases = {
    applications: [
      'core/applications',
      { slug: 'vx-application', meta_description: 'Test' },
      { meta_description: 'Change' },
    ],
    flows: [
      'flows/instances',
      { slug: 'vx-flow', title: 'Test', designation: 'authentication' },
      { title: 'Change' },
    ],
    groups: ['core/groups', { attributes: { test: 'one' } }, { attributes: { test: 'two' } }],
    'scope-property-mappings': [
      'propertymappings/provider/scope',
      { scope_name: 'vx_scope', expression: 'return {}' },
      { scope_name: 'vx_other' },
    ],
    policies: [
      'policies/expression',
      { type: 'expression', expression: 'return False' },
      { execution_logging: true },
    ],
    stages: [
      'stages/identification',
      { type: 'identification', user_fields: ['username'] },
      { show_matched_user: false },
    ],
    brands: [
      'core/brands',
      {
        domain: 'vx.invalid',
        branding_title: 'Test',
        branding_logo: '/static/dist/assets/icons/icon.png',
        branding_favicon: '/static/dist/assets/icons/icon.png',
      },
      { branding_title: 'Change' },
    ],
    sources: [
      'sources/ldap',
      {
        type: 'ldap',
        slug: 'vx-source',
        enabled: false,
        server_uri: 'ldap://127.0.0.1:389',
        base_dn: 'dc=vx,dc=invalid',
      },
      { base_dn: 'dc=other,dc=invalid' },
    ],
    'oauth2-providers': [
      'providers/oauth2',
      { ...refs, client_type: 'public', redirect_uris: ['https://vx.invalid/auth'] },
      { redirect_uris: ['https://vx.invalid/other'] },
    ],
    'ldap-providers': [
      'providers/ldap',
      { ...refs, base_dn: 'dc=vx,dc=invalid' },
      { base_dn: 'dc=other,dc=invalid' },
    ],
    'proxy-providers': [
      'providers/proxy',
      {
        ...refs,
        mode: 'proxy',
        external_host: 'https://vx.invalid',
        internal_host: 'https://internal.invalid',
      },
      { internal_host: 'https://other.invalid' },
    ],
    'saml-providers': [
      'providers/saml',
      { ...refs, acs_url: 'https://vx.invalid/saml' },
      { acs_url: 'https://vx.invalid/other' },
    ],
  }
  const handlers = ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback']
  await build({
    ...bundle,
    entryPoints: Object.keys(cases).flatMap((id) =>
      handlers.map((h) => join(dir, 'config-types', id, h + '.ts')),
    ),
    outbase: join(dir, 'config-types'),
    outdir: join(temp, 'handlers'),
  })
  const runner = await prepareRunners('authentik', cases, dir, temp)
  const results = []
  for (const [id, [path, input, edit]] of Object.entries(cases)) {
    try {
      phase = id + ' initial read'
      const fields = { name: 'vx-' + id, ...input }
      const identity = fields.domain ? 'domain' : fields.slug ? 'slug' : 'name'
      const lookup = async () => {
        const matches = (await listAll(base + path + '/', token)).filter(
          (row) => row[identity] === fields[identity],
        )
        assert.ok(matches.length <= 1)
        return matches[0]
      }
      assert.ok(!(await lookup()))
      const makeCanvas = (f) => ({ items: [{ name: 'sandbox', fields: f }] })
      const canvas = makeCanvas(fields)
      const ctx = { canvas, deployedConfig: canvas, settings: {}, component, credential: { apiToken: token } }
      const run = (handler, extra = {}) =>
        req(join(temp, 'handlers', id, handler + '.js')).default({ ...ctx, ...extra })
      const verify = async (changed) => {
        const drift = await run('driftDetect')
        assert.ok(drift.checked !== false)
        if (drift.hasDrift !== changed)
          console.log(
            'differing fields',
            drift.diffs.map((d) => d.field),
          )
        assert.equal(drift.hasDrift, changed)
      }
      const deploy = async (c) => {
        assert.ok((await run('validate', { canvas: c })).valid)
        const d = await run('deploy', { canvas: c })
        if (!d.success) console.log(id, d.message.match(/HTTP \d+|"(\w+)":/g))
        assert.ok(d.success && d.rollbackData)
        return d.rollbackData
      }
      const undo = async (rollbackData) => assert.ok((await run('rollback', { rollbackData })).success)
      phase = id + ' create'
      const original = await deploy(canvas)
      phase = id + ' readback'
      const row = await lookup()
      assert.ok(row)
      assert.ok((await run('healthCheck')).healthy)
      await verify(false)
      phase = id + ' edition checks'
      const runners = await runner(id, ctx)
      phase = id + ' update'
      const revised = makeCanvas({ ...fields, ...edit })
      const prior = await deploy(revised)
      assert.ok((await lookup()).pk === row.pk)
      const clean = await run('driftDetect', { deployedConfig: revised })
      assert.ok(clean.checked !== false && !clean.hasDrift)
      await verify(true)
      const driftRunners = await runner(id, ctx, true)
      phase = id + ' restore'
      await undo(prior)
      await verify(false)
      phase = id + ' remove'
      await undo(original)
      assert.ok(!(await lookup()))
      await verify(true)
      results.push({
        id: 'authentik/' + id,
        ok: true,
        steps: [
          'Validate',
          'Deploy',
          'Read back',
          'Health',
          'Verify clean',
          'Replace',
          'Detect change',
          'Restore existing',
          'Verify restoration',
          'Roll back',
          'Verify removal',
        ],
        runners,
        driftRunners,
      })
      console.log(id, 'passed', Object.keys(runners))
    } catch (err) {
      console.error(phase, err.code ?? err.name, err.stack?.match(/check-authentik-sandbox.mjs:\d+/)?.[0])
      process.exitCode = 1
    }
  }
  if (process.env.AUTHENTIK_RESULTS && results.length)
    writeFileSync(
      process.env.AUTHENTIK_RESULTS,
      JSON.stringify({ version: 'authentik 2026.11.1', recorded: new Date(), results }, null, 2),
    )
} catch (err) {
  console.error(
    'authentik failed during',
    phase,
    err.code ?? err.name,
    err.stack?.match(/check-authentik-sandbox.mjs:\d+/)?.[0],
  )
  process.exitCode = 1
} finally {
  for (const id of containers)
    try {
      docker('rm', '-fv', id)
    } catch {
      process.exitCode = 1
    }
  if (network) docker('network', 'rm', network)
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 })
}
