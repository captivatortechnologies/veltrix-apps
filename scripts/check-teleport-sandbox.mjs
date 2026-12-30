import { execFileSync } from 'node:child_process'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'
import { request } from 'node:https'

const image =
  'public.ecr.aws/gravitational/teleport-distroless@sha256:28f37c6c2202ab50afab34abebb6ed5b0f7f34d655f3e9b072f832b661d32218'
const temp = mkdtempSync(join(tmpdir(), 'vx-tp-'))
const conf = join(temp, 'config')
const dir = resolve('apps/teleport')
const req = createRequire(import.meta.url)
const options = { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }
const docker = (...args) => execFileSync('docker', args, options).trim()
const password = randomBytes(16).toString('hex') + 'A!b4'
let network,
  container,
  peer,
  phase = 'startup'
try {
  mkdirSync(conf)
  const key = join(conf, 'proxy.key'),
    crt = join(conf, 'proxy.crt')
  const cnf = join(temp, 'tls.cnf')
  writeFileSync(cnf, '[req]\ndistinguished_name=dn\n[dn]\n')
  execFileSync(
    process.env.OPENSSL || 'openssl',
    [
      'req',
      '-config',
      cnf,
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-keyout',
      key,
      '-out',
      crt,
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=IP:127.0.0.1,DNS:localhost,DNS:trust.local',
    ],
    options,
  )
  const ca = readFileSync(crt, 'utf8')
  writeFileSync(
    join(conf, 'teleport.yaml'),
    `version: v3
teleport:
  nodename: veltrix
  data_dir: /var/lib/teleport
auth_service:
  enabled: yes
  cluster_name: veltrix.local
  authentication:
    type: local
    second_factor: otp
    webauthn:
      rp_id: localhost
  proxy_listener_mode: multiplex
db_service:
  enabled: yes
  resources:
    - labels:
        '*': '*'
ssh_service:
  enabled: no
proxy_service:
  enabled: yes
  web_listen_addr: 0.0.0.0:3080
  public_addr: localhost:3080
  https_keypairs:
    - key_file: /etc/teleport/proxy.key
      cert_file: /etc/teleport/proxy.crt
`,
  )
  network = docker(
    'network',
    'create',
    '--opt',
    'com.docker.network.bridge.enable_ip_masquerade=false',
    'vx-tp-' + randomUUID(),
  )
  const other = join(temp, 'peer')
  mkdirSync(other)
  for (const f of ['proxy.key', 'proxy.crt']) writeFileSync(join(other, f), readFileSync(join(conf, f)))
  writeFileSync(
    join(other, 'teleport.yaml'),
    readFileSync(join(conf, 'teleport.yaml'), 'utf8')
      .replace('veltrix.local', 'trust.local')
      .replace('localhost:3080', 'trust.local:3080'),
  )
  peer = docker(
    'run',
    '--rm',
    '-d',
    '--network',
    network,
    '--network-alias',
    'trust.local',
    '--cpus',
    '1',
    '-v',
    other + ':/etc/teleport:ro',
    image,
  )
  container = docker(
    'run',
    '--rm',
    '-d',
    '--network',
    network,
    '-e',
    'SSL_CERT_FILE=/etc/teleport/proxy.crt',
    '--cpus',
    '2',
    '-v',
    conf + ':/etc/teleport:ro',
    '-p',
    '127.0.0.1::3080',
    image,
  )
  assert.match(container, /^[0-9a-f]{64}$/)
  const endpoint = docker('port', container, '3080/tcp')
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/)
  const component = {
    id: 'sandbox',
    hostname: endpoint,
    port: endpoint.split(':')[1],
    type: ['teleport-proxy'],
  }
  const tctl = (...args) =>
    docker('exec', container, '/usr/local/bin/tctl', '-c', '/etc/teleport/teleport.yaml', ...args)
  function api(path, method = 'GET', data, headers = {}) {
    return new Promise((resolve, reject) => {
      const r = request(
        'https://' + endpoint + path,
        { method, ca, headers: { ...headers, 'Content-Type': 'application/json' }, timeout: 5000 },
        (res) => {
          let body = ''
          res.on('data', (c) => (body += c))
          res.on('end', () => resolve({ body, headers: res.headers, status: res.statusCode }))
        },
      )
      r.on('error', reject)
      r.on('timeout', () => r.destroy(Error('timeout')))
      r.end(data ? JSON.stringify(data) : undefined)
    })
  }
  phase = 'ready'
  for (let i = 0; i < 40; i++) {
    if (docker('inspect', '--format', '{{.State.Running}}', container) !== 'true') throw Error('stopped')
    try {
      if ((await api('/webapi/ping')).status === 200) break
    } catch {}
    await delay(900)
  }
  phase = 'user'
  const invitation = tctl('users', 'add', 'veltrix-review', '--roles=editor,access,auditor')
  const id = invitation.match(/\/web\/invite\/([a-zA-Z0-9_-]+)/)?.[1]
  assert.ok(id)
  phase = 'register'
  const registration = await api('/v1/webapi/mfa/token/' + id + '/registerchallenge', 'POST', {
    deviceType: 'totp',
  })
  const response = JSON.parse(registration.body)
  const { data, width, height } = req('pngjs').PNG.sync.read(Buffer.from(response.totp.qrCode, 'base64'))
  const value = req('jsqr')(new Uint8ClampedArray(data), width, height)
  const totpSecret = new URL(value.data).searchParams.get('secret')
  assert.ok(totpSecret)
  await build({
    bundle: true,
    platform: 'node',
    format: 'cjs',
    entryPoints: [join(dir, 'lib/totp.ts')],
    outdir: temp,
  })
  const { generateTotp } = req(join(temp, 'totp.js'))
  const signed = await api('/v1/webapi/users/password/token', 'PUT', {
    token: id,
    password: Buffer.from(password).toString('base64'),
    deviceName: 'sandbox',
    second_factor_token: generateTotp(totpSecret),
  })
  if (signed.status !== 200) throw Error('registration ' + signed.status)
  phase = 'login'
  await delay(30600 - (Date.now() % 30000))
  const login = await api('/v1/webapi/sessions/web', 'POST', {
    user: 'veltrix-review',
    pass: password,
    second_factor_token: generateTotp(totpSecret),
  })
  assert.equal(login.status, 200)
  const { token, expires_in } = JSON.parse(login.body)
  const cookie = login.headers['set-cookie']
    .find((s) => s.startsWith('__Host-session='))
    .split(';')[0]
    .slice('__Host-session='.length)
  const webSession = {
    token,
    cookie,
    expiresAtMs: Date.now() + Number(expires_in) * 1000,
    origin: 'https://' + endpoint,
  }
  const credential = { username: 'veltrix-review', apiToken: JSON.stringify({ webSession, proxyCa: ca }) }
  phase = 'peer'
  const grant = JSON.parse(
    docker(
      'exec',
      peer,
      '/usr/local/bin/tctl',
      '-c',
      '/etc/teleport/teleport.yaml',
      'tokens',
      'add',
      '--type=trusted_cluster',
      '--ttl=5m',
      '--format=json',
    ),
  )
  const joinToken = grant.metadata?.name ?? grant.token ?? (typeof grant === 'string' ? grant : null)
  assert.ok(joinToken)
  const cases = {
    roles: { name: 'vx-role', spec: 'allow:\n  logins: [reviewer]' },
    'machine-id-bots': { botName: 'vx-bot', roles: ['access'] },
    databases: { name: 'vx-db', protocol: 'postgres', uri: 'db.invalid:5432' },
    'discovery-config': {
      name: 'vx-discovery',
      discoveryGroup: 'vx-lab',
      awsMatchersJson: '[{"types":["ec2"],"regions":["us-east-1"],"tags":{"env":["lab"]}}]',
    },
    'github-connectors': {
      name: 'vx-git',
      spec:
        'client_id: example\nclient_secret: ' +
        randomUUID() +
        '\nredirect_url: https://localhost:3080/v1/webapi/github/callback\nteams_to_roles:\n  - organization: example\n    team: review\n    roles: [access]',
    },
    'trusted-clusters': {
      name: 'trust.local',
      spec:
        'enabled: true\ntoken: ' +
        joinToken +
        '\ntunnel_addr: trust.local:3080\nweb_proxy_addr: trust.local:3080\nrole_map:\n  - remote: reviewer\n    local: [access]',
    },
  }
  const out = join(temp, 'handlers')
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    outdir: out,
    outbase: join(dir, 'config-types'),
    entryPoints: Object.keys(cases).flatMap((id) =>
      ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback'].map((h) =>
        join(dir, 'config-types', id, h + '.ts'),
      ),
    ),
  })
  const check = await prepareRunners('teleport', cases, dir, temp)
  const results = []
  const headers = { Cookie: '__Host-session=' + cookie, Authorization: 'Bearer ' + token }
  const site = 'sites/veltrix.local/'
  const urls = {
    roles: 'roles/vx-role',
    'machine-id-bots': site + 'machine-id/bot/vx-bot',
    databases: site + 'databases/vx-db',
    'github-connectors': 'github/connector/vx-git',
    'discovery-config': site + 'discoveryconfig/vx-discovery',
    'trusted-clusters': 'trustedcluster',
  }
  for (const [key, fields] of Object.entries(cases)) {
    const items = [{ name: key, fields }],
      canvas = { items, sections: items },
      ctx = { canvas, deployedConfig: canvas, settings: {}, component, credential }
    const run = (h, extra = {}) => req(join(out, key, h + '.js')).default({ ...ctx, ...extra })
    const isDb = key === 'databases'
    async function confirm(present, uri) {
      for (let i = 0; i < 22; i++) {
        const res = await api('/v1/webapi/' + urls[key], 'GET', null, headers)
        if (key === 'trusted-clusters') {
          if (
            res.status === 200 &&
            JSON.parse(res.body).some((item) => item.name === fields.name) === present
          )
            return
        } else if (present && res.status === 200 && (!uri || JSON.parse(res.body).uri === uri)) return
        else if (!present && res.status === 404) return
        await delay(900)
      }
      throw Error('Registration check')
    }
    phase = key + ' validate'
    assert.ok((await run('validate')).valid)
    if (isDb) {
      phase = key + ' seed'
      const seed = await api(
        '/v1/webapi/' + site + 'databases',
        'POST',
        { ...fields, labels: [], overwrite: false, uri: 'old.invalid:5432' },
        headers,
      )
      assert.equal(seed.status, 200)
      await confirm(true, 'old.invalid:5432')
    } else await confirm(false)
    phase = key + ' deploy'
    const d = await run('deploy')
    assert.ok(d.success)
    phase = key + ' read'
    await confirm(true, fields.uri)
    phase = key + ' health'
    assert.ok((await run('healthCheck')).healthy)
    phase = key + ' comparison'
    const clean = await run('driftDetect')
    assert.ok(clean.checked && !clean.hasDrift)
    phase = key + ' edition checks'
    const runners = await check(key, ctx)
    phase = key + ' rollback'
    assert.ok((await run('rollback', { rollbackData: d.rollbackData })).success)
    phase = key + ' restoration'
    await confirm(isDb, 'old.invalid:5432')
    phase = key + ' drift'
    const drift = await run('driftDetect')
    assert.ok(drift.checked && drift.hasDrift)
    const driftRunners = await check(key, ctx, true)
    results.push({
      id: 'teleport/' + key,
      ok: true,
      steps: [
        'Validate',
        'Deploy',
        'Read back',
        'Health',
        'Verify clean',
        'Roll back',
        isDb ? 'Verify restoration' : 'Verify removal',
        'Detect change',
      ],
      runners,
      driftRunners,
    })
    console.log(key, 'passed', Object.keys(runners))
  }
  if (process.env.TELEPORT_RESULTS)
    writeFileSync(
      process.env.TELEPORT_RESULTS,
      JSON.stringify({ version: 'Teleport 18.11.13', recorded: new Date(), results }, null, 2),
    )
} catch (err) {
  console.error(
    'Teleport failed at',
    phase,
    err.code || err.name,
    err.stack
      ?.split('\n')
      .find((line) => line.trim().startsWith('at '))
      ?.slice(-96),
  )
  process.exitCode = 1
} finally {
  if (container && /^[0-9a-f]{64}$/.test(container)) {
    try {
      docker('rm', '-f', container)
    } catch {}
  }
  if (peer && /^[0-9a-f]{64}$/.test(peer)) {
    try {
      docker('rm', '-f', peer)
    } catch {}
  }
  if (network) docker('network', 'rm', network)
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 })
}
