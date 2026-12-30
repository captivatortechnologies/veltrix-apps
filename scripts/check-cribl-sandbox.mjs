// Creates only disposable loopback containers. Run once for each CRIBL_MODE.
// Set CRIBL_RESULTS to a distinct JSON file for each mode.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'node:https'
import { request } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { prepareRunners } from './vendor-runners.mjs'

const leader = process.env.CRIBL_MODE === 'leader'
assert.ok(['leader', 'standalone'].includes(process.env.CRIBL_MODE) && process.env.CRIBL_RESULTS)
const image = 'cribl/cribl@sha256:a01e1d0875c227cf296d0cd97cdca9a97b484077bd4d735f0a099ec9e0a4ea03'
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
const temp = mkdtempSync(join(tmpdir(), 'vx-cribl-'))
const host = '127.0.0.1'
const net = 'vx-cribl-' + randomUUID()
let container, relay, network
let stage = 'start'
try {
  network = docker('network', 'create', '--opt', 'com.docker.network.bridge.enable_ip_masquerade=false', net)
  container = docker(
    'run',
    '--rm',
    '-d',
    '--network',
    net,
    '--cpus',
    '3',
    '-e',
    leader ? 'CRIBL_DIST_MODE=master' : 'CRIBL_MAX_WORKERS=1',
    '-p',
    '127.0.0.1::9000',
    image,
  )
  assert.match(container, /^[a-f0-9]{64}$/)
  const endpoint = docker('port', container, '9000/tcp')
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/)
  const url = 'http://' + endpoint
  stage = 'ready'
  let ready = false
  for (let i = 0; i < 45; i++) {
    try {
      const res = await fetch(url + '/api/v1/health', {
        redirect: 'error',
        signal: AbortSignal.timeout(1500),
      })
      if (res.ok) {
        ready = true
        break
      }
    } catch {}
    await delay(500)
  }
  if (!ready) throw Error('Startup timed out')
  stage = 'sign in'
  await delay(3500)
  // The default account belongs only to this newly created isolated container.
  const login = await fetch(url + '/api/v1/auth/login', {
    method: 'POST',
    redirect: 'error',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin' }),
  })
  if (!login.ok) throw Error('Login ' + login.status)
  const session = await login.json()
  const token = session.token
  assert.ok(token)
  const headers = {
    Connection: 'close',
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json',
  }
  async function api(path, method = 'GET', body) {
    const r = await fetch(url + '/api/v1/' + path, {
      method,
      headers,
      redirect: 'error',
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(16000),
    })
    const txt = await r.text()
    let data
    try {
      data = JSON.parse(txt)
    } catch {}
    return { status: r.status, data, ok: r.ok }
  }
  stage = 'local TLS'
  const keyFile = join(temp, 'server-key.pem'),
    certFile = join(temp, 'server.pem')
  const config = join(temp, 'openssl.cnf')
  writeFileSync(config, '[req]\ndistinguished_name=dn\n[dn]\n')
  execFileSync(
    process.env.OPENSSL || 'openssl',
    [
      'req',
      '-config',
      config,
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-keyout',
      keyFile,
      '-out',
      certFile,
    ],
    { stdio: 'ignore', windowsHide: true },
  )
  stage = 'tls relay'
  const key = readFileSync(keyFile, 'utf8'),
    cert = readFileSync(certFile, 'utf8')
  // Pass HTTPS traffic to the fresh Cribl instance without rewriting API routes or responses.
  relay = createServer({ key, cert }, (req, res) => {
    const upstream = request(
      {
        host,
        port: Number(endpoint.split(':')[1]),
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: endpoint, connection: 'close' },
        agent: false,
        timeout: 12000,
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers)
        response.pipe(res)
      },
    )
    upstream.on('timeout', () => upstream.destroy())
    upstream.on('error', () => res.writeHead(502).end())
    req.pipe(upstream)
  })
  relay.listen(0, host)
  await once(relay, 'listening')
  const dir = resolve('apps/cribl')
  if (leader) {
    let state
    for (let i = 0; i < 25; i++) {
      const r = await api('m/default/lib/regex')
      state = r.status
      if (r.status === 200) break
      await delay(4000)
    }
    console.log('leader group ready', state)
    assert.equal(state, 200)
    const id = 'worker-group-settings'
    const path = 'm/default/system/settings/conf'
    const results = []
    for (const [kind, p, reason] of [
      ['notifications', 'notifications', /license.*prohibits notifications/i],
      ['subscriptions', 'm/default/system/subscriptions', /projects is an enterprise feature/i],
    ]) {
      const response = await api(p)
      if ([403, 500].includes(response.status) && reason.test(response.data?.message || '')) {
        results.push({ id: 'cribl/' + kind, ok: false, steps: [], blocked: 'cribl-license' })
      }
    }
    const read = async () => {
      const r = await api(path)
      assert.equal(r.status, 200)
      return r.data.items[0].shutdown.drainTimeout
    }
    stage = 'settings baseline'
    const prior = await read()
    assert.ok(Number.isFinite(prior))
    const fields = {
      worker_group: 'default',
      settings: JSON.stringify({ shutdown: { drainTimeout: prior + 1 } }),
    }
    const items = [{ name: 'default', id: 'test', fields }]
    const canvas = { items, sections: items }
    const ctx = {
      component: { id: 'qa', hostname: host, port: String(relay.address().port), type: ['cribl-leader'] },
      credential: { apiToken: token },
      canvas,
      deployedConfig: canvas,
      settings: { default_worker_group: 'default' },
    }
    const req = createRequire(import.meta.url)
    const outdir = join(temp, 'handlers')
    const names = ['validate', 'deploy', 'driftDetect', 'healthCheck', 'rollback']
    await build({
      platform: 'node',
      format: 'cjs',
      bundle: true,
      outdir,
      entryPoints: names.map((h) => join(dir, 'config-types', id, h + '.ts')),
    })
    const check = await prepareRunners('cribl', { [id]: true }, dir, temp)
    const run = (h, extra = {}) => req(join(outdir, h + '.js')).default({ ...ctx, ...extra })
    stage = 'validate'
    assert.ok((await run('validate')).valid)
    stage = 'settings deploy'
    const applied = await run('deploy')
    if (!applied.success)
      console.log('worker settings', String(applied.message).match(/HTTP [0-9]+/)?.[0] || 'could not verify')
    assert.ok(applied.success)
    assert.equal(await read(), prior + 1)
    assert.deepEqual(applied.rollbackData.previous[0].settings, { shutdown: { drainTimeout: prior } })
    stage = 'settings health'
    assert.ok((await run('healthCheck')).healthy)
    stage = 'leader runner'
    const runners = await check(id, ctx)
    stage = 'restore'
    assert.ok((await run('rollback', { rollbackData: applied.rollbackData })).success)
    assert.equal(await read(), prior)
    const driftRunners = await check(id, ctx, true)
    results.push({
      id: 'cribl/' + id,
      ok: true,
      steps: [
        'Validate',
        'Deploy',
        'Read back',
        'Health',
        'Verify clean',
        'Roll back',
        'Verify restoration',
        'Detect restored value',
      ],
      runners,
      driftRunners,
    })
    console.log(
      'Leader',
      results.map((r) => [r.id, r.ok ? 'passed' : r.blocked]),
    )
    writeFileSync(
      process.env.CRIBL_RESULTS,
      JSON.stringify({ version: 'Cribl Stream 4.21.2', recorded: new Date(), results }, null, 2),
    )
  } else {
    for (let i = 0; i < 12; i++) {
      try {
        if ((await api('lib/schemas')).ok) break
      } catch {}
      await delay(2000)
    }
    stage = 'pack repository'
    docker('exec', container, 'sh', '-ec', `
      mkdir -p /tmp/pack/default/pipelines
      cd /tmp/pack
      echo '{"name":"vxpack","displayName":"Sample","version":"1.0.0","author":"Veltrix","description":"Sandbox only"}' > package.json
      echo 'routes: []' > default/pipelines/routes.yml
      git init -b main
      git add .
      git -c user.name=Veltrix -c user.email=local@example.invalid commit -m 'Local test pack'
    `)
    await delay(250)
    // Wait for the input service that Cribl needs during installation.
    for (let i = 0; i < 25; i++) {
      if ((await api('system/inputs')).ok) break
      await delay(1000)
    }
    const id = 'vx_sample'
    const cases = {
      packs: ['packs', { id: 'vxpack', source: 'git+file:///tmp/pack', spec: 'main' }],
      regexes: ['lib/regex', { id, regex: '^sample$', description: 'QA' }],
      'grok-patterns': ['lib/grok', { id, content: 'VXWORD [a-z]+' }],
      lookups: ['system/lookups', { id: 'vx_sample.csv', content: 'id,label\n1,alpha\n' }],
      schemas: [
        'lib/schemas',
        { id, schema: JSON.stringify({ type: 'object', properties: { sample: { type: 'string' } } }) },
      ],
      'event-breakers': ['lib/breakers', { id, rules: '[]', description: 'QA' }],
      'hmac-functions': [
        'lib/hmac-functions',
        { id, header_name: 'X-Sample', header_expression: '"test"', string_builders: ['"sample"'] },
      ],
      secrets: ['system/secrets', { id, secret_type: 'text', description: 'QA', value: randomUUID() }],
      certificates: ['system/certificates', { id, cert, priv_key: key, description: 'QA' }],
      'database-connections': [
        'lib/database-connections',
        {
          id,
          description: 'QA',
          database_type: 'postgres',
          auth_type: 'connectionString',
          connection_string: 'postgres://127.0.0.1:2/sandbox',
        },
      ],
      collectors: [
        'lib/jobs',
        {
          id,
          conf: JSON.stringify({
            type: 'collection',
            collector: {
              type: 'rest',
              conf: {
                collectUrl: '"http://127.0.0.1:2/sample"',
                collectMethod: 'get',
                authentication: 'none',
                decodeUrl: true,
                timeout: 600,
              },
            },
            schedule: { enabled: false },
            description: 'QA',
          }),
        },
      ],
    }
    const check = await prepareRunners('cribl', cases, dir, temp)
    const req = createRequire(import.meta.url)
    const names = ['validate', 'deploy', 'driftDetect', 'healthCheck', 'rollback']
    const outdir = join(temp, 'handlers')
    await build({
      platform: 'node',
      format: 'cjs',
      bundle: true,
      outdir,
      outbase: join(dir, 'config-types'),
      entryPoints: Object.keys(cases).flatMap((kind) =>
        names.map((h) => join(dir, 'config-types', kind, h + '.ts')),
      ),
    })
    const results = []
    const attempts = []
    for (const [kind, [path, fields]] of Object.entries(cases)) {
      const items = [{ id: 'qa', name: fields.id, fields }]
      const canvas = { items, sections: items }
      const ctx = {
        component: { id: 'qa', hostname: host, port: String(relay.address().port), type: ['standalone'] },
        credential: { apiToken: token },
        canvas,
        deployedConfig: canvas,
        settings: { default_worker_group: '' },
      }
      const run = (h, extra = {}) => req(join(outdir, kind, h + '.js')).default({ ...ctx, ...extra })
      const steps = []
      const list = async () => {
        const result = await api(path)
        if (!result.ok || !Array.isArray(result.data?.items)) throw Error('List HTTP ' + result.status)
        return result.data.items.find((row) => row.id === fields.id)
      }
      try {
        stage = 'validate'
        const validation = await run('validate')
        assert.ok(validation.valid)
        steps.push('Validate')
        stage = 'baseline'
        assert.equal(await list(), undefined)
        stage = 'deploy'
        const deployed = await run('deploy')
        if (!deployed.success) throw Error(deployed.message.match(/HTTP [0-9]+/)?.[0] || 'Deployment refused')
        steps.push('Deploy')
        stage = 'read'
        const record = await list()
        assert.ok(record)
        const drift = await run('driftDetect')
        if (drift.checked === false || drift.hasDrift) {
          throw Error('Read mismatch')
        }
        steps.push('Read back')
        stage = 'health'
        const health = await run('healthCheck')
        assert.ok(health.healthy)
        steps.push('Health')
        stage = 'runners'
        const runners = await check(kind, ctx)
        steps.push('Verify clean')
        stage = 'rollback'
        const rollback = await run('rollback', { rollbackData: deployed.rollbackData })
        assert.ok(rollback.success)
        steps.push('Roll back')
        assert.equal(await list(), undefined)
        steps.push('Verify removal')
        stage = 'drift'
        const after = await run('driftDetect')
        assert.ok(after.checked !== false && after.hasDrift && after.diffs.length)
        const driftRunners = await check(kind, ctx, true)
        steps.push('Detect removal')
        results.push({ id: 'cribl/' + kind, ok: true, steps, runners, driftRunners })
        console.log(kind, 'passed')
      } catch (err) {
        const status = String(err.message).match(/HTTP [0-9]+/)?.[0]
        console.log(kind, stage, status || err.name)
        attempts.push({ id: 'cribl/' + kind, stage, status, steps })
      }
    }
    if (process.env.CRIBL_RESULTS)
      writeFileSync(
        process.env.CRIBL_RESULTS,
        JSON.stringify({ version: 'Cribl Stream 4.21.2', recorded: new Date(), results, attempts }, null, 2),
      )
    if (attempts.length) process.exitCode = 1
  }
} catch (e) {
  console.error('Cribl stage', stage, e.code || e.name)
  process.exitCode = 1
} finally {
  relay?.close()
  if (container && /^[a-f0-9]{64}$/.test(container)) docker('rm', '-f', container)
  if (network) docker('network', 'rm', network)
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 })
}
