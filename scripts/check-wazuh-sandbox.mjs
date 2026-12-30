import { execFileSync } from 'node:child_process'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'

const image = 'wazuh/wazuh-manager@sha256:dea2fa1e6d5062147b6a85b241f5f501c5f1ba4b817d12bda06f7870a89ad561'
const docker = (...args) =>
  execFileSync('docker', args, {
    windowsHide: true,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, API_USERNAME: 'wazuh-wui', API_PASSWORD: password },
  }).trim()
const password = randomBytes(18).toString('hex') + 'X!a9'
const dir = resolve('apps/wazuh')
const req = createRequire(import.meta.url)
const temp = mkdtempSync(join(tmpdir(), 'vx-wazuh-'))
let network,
  container,
  phase = 'startup'
try {
  network = docker(
    'network',
    'create',
    '--opt',
    'com.docker.network.bridge.enable_ip_masquerade=false',
    'vx-wazuh-' + randomUUID(),
  )
  container = docker(
    'run',
    '--rm',
    '-d',
    '--network',
    network,
    '--hostname',
    'wazuh.manager',
    '--cpus',
    '3',
    '-p',
    '127.0.0.1::55000',
    '-e',
    'API_USERNAME',
    '-e',
    'API_PASSWORD',
    '-e',
    'INDEXER_URL=https://127.0.0.1:9200',
    image,
  )
  assert.match(container, /^[0-9a-f]{64}$/)
  const endpoint = docker('port', container, '55000/tcp')
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/)
  const component = {
    id: 'sandbox',
    hostname: '127.0.0.1',
    port: endpoint.split(':')[1],
    type: ['wazuh-manager'],
  }
  const base = 'https://' + endpoint
  await build({
    bundle: true,
    platform: 'node',
    format: 'cjs',
    entryPoints: [join(dir, 'lib/wazuhApi.ts')],
    outdir: temp,
  })
  const { wazuhRequest, authenticate, bearerHeader } = req(join(temp, 'wazuhApi.js'))
  phase = 'ready'
  for (let i = 0; i < 80; i++) {
    try {
      const r = await wazuhRequest(base + '/', { timeoutMs: 1800 })
      if (r.status === 401) break
    } catch {}
    await delay(1000)
  }
  phase = 'auth'
  let token
  for (let i = 0; i < 30; i++) {
    try {
      token = await authenticate(base, { username: 'wazuh-wui', password })
      break
    } catch {
      await delay(1000)
    }
  }
  assert.ok(token)
  const headers = bearerHeader(token)
  const api = (path, method = 'GET', body) =>
    wazuhRequest(base + path, {
      method,
      headers: { ...headers, 'Content-Type': 'application/octet-stream' },
      body,
    })
  const config = '/manager/configuration?raw=true'
  const original = (await api(config)).body
  const changed = original.replace(
    '<log_alert_level>3</log_alert_level>',
    '<log_alert_level>2</log_alert_level>',
  )
  assert.ok(changed !== original)
  const cases = {
    'agent-groups': {
      path: '/groups/veltrix/files/agent.conf?raw=true',
      code: 1710,
      fields: {
        groupName: 'veltrix',
        agentConf: '<agent_config><syscheck><frequency>7200</frequency></syscheck></agent_config>',
      },
    },
    'custom-rules': {
      path: '/rules/files/veltrix.xml?raw=true',
      code: 1415,
      fields: {
        filename: 'veltrix.xml',
        rulesXml:
          '<group name="veltrix,"><rule id="100501" level="3"><match>veltrix example</match><description>Sample</description></rule></group>',
      },
    },
    'custom-decoders': {
      path: '/decoders/files/veltrix.xml?raw=true',
      code: 1503,
      fields: {
        filename: 'veltrix.xml',
        decodersXml: '<decoder name="vxsample"><program_name>vxsample</program_name></decoder>',
      },
    },
    'manager-configuration': { path: config, fields: { ossecConfXml: changed } },
  }
  const runnersCheck = await prepareRunners('wazuh', cases, dir, temp)
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    outdir: join(temp, 'handlers'),
    outbase: join(dir, 'config-types'),
    entryPoints: Object.keys(cases).flatMap((id) =>
      ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback'].map((h) =>
        join(dir, 'config-types', id, h + '.ts'),
      ),
    ),
  })
  const normalize = (xml) => xml.trim().replace(/>\s+</g, '><')
  async function waitForManager() {
    await delay(5000)
    for (let i = 0; i < 70; i++) {
      try {
        const r = await api('/manager/status')
        if (r.status === 401)
          Object.assign(
            headers,
            bearerHeader((token = await authenticate(base, { username: 'wazuh-wui', password }))),
          )
        if (r.ok && JSON.parse(r.body).data.affected_items[0]['wazuh-analysisd'] === 'running') return
      } catch {}
      await delay(1200)
    }
    throw Error('Timeout')
  }
  phase = 'analysis service'
  await waitForManager()
  const report = JSON.parse((await api('/manager/status')).body)
  console.log(
    'status',
    report.error,
    report.data?.total_failed_items,
    report.data?.affected_items?.[0]?.['wazuh-analysisd'],
  )
  const results = []
  for (const [id, { path, fields, code }] of Object.entries(cases)) {
    const items = [{ name: 'sandbox', fields }]
    const canvas = { items, sections: items }
    const ctx = { component, credential: { apiToken: token }, canvas, deployedConfig: canvas, settings: {} }
    const run = (handler, extra = {}) =>
      req(join(temp, 'handlers', id, handler + '.js')).default({ ...ctx, ...extra })
    const xmlKey = Object.keys(fields).find((k) => k.endsWith('Xml') || k === 'agentConf')
    phase = id + ' validation'
    assert.ok((await run('validate')).valid)
    const deploy = async (extra = {}) => {
      phase = id + ' deploy'
      const d = await run('deploy', extra)
      if (!d.success) {
        phase += ' ' + d.message
        throw Error('Deploy')
      }
      phase = id + ' readiness'
      if (id !== 'agent-groups') await waitForManager()
      ctx.credential.apiToken = token
      return d.rollbackData
    }
    const restore = async (rollbackData) => {
      phase = id + ' rollback'
      assert.ok((await run('rollback', { rollbackData })).success)
      if (id === 'manager-configuration') await waitForManager()
      ctx.credential.apiToken = token
    }
    const backup = await deploy()
    phase = id + ' verify'
    const written = (await api(path)).body
    assert.ok(normalize(written) === normalize(fields[xmlKey]))
    const health = await run('healthCheck')
    if (!health.healthy) console.log(health.checks[0].message)
    assert.ok(health.healthy)
    const clean = await run('driftDetect')
    assert.ok(clean.checked && !clean.hasDrift)
    phase = id + ' edition checks'
    const runners = await runnersCheck(id, ctx)
    if (code) {
      const xml = fields[xmlKey]
        .replace('7200', '3600')
        .replace('Sample', 'Updated')
        .replaceAll('vxsample', 'vxupdated')
      assert.ok(xml !== fields[xmlKey])
      const second = await deploy({ canvas: { items: [{ fields: { ...fields, [xmlKey]: xml } }] } })
      assert.ok(normalize((await api(path)).body) === normalize(xml))
      assert.ok((await run('driftDetect')).hasDrift)
      await restore(second)
      assert.ok(normalize((await api(path)).body) === normalize(written))
    }
    await restore(backup)
    phase = id + ' restoration'
    const after = await api(path)
    if (code) {
      const data = JSON.parse(after.body)
      assert.equal(data.data?.failed_items[0]?.error?.code ?? data.error, code)
    } else assert.ok(normalize(after.body) === normalize(original))
    const drift = await run('driftDetect')
    assert.ok(drift.checked && drift.hasDrift)
    const driftRunners = await runnersCheck(id, ctx, true)
    results.push({
      id: 'wazuh/' + id,
      ok: true,
      steps: [
        'Validate',
        'Deploy',
        'Read back',
        'Health',
        'Verify clean',
        ...(code ? ['Replace', 'Restore existing'] : []),
        'Roll back',
        'Verify restoration',
        'Detect change',
      ],
      runners,
      driftRunners,
    })
    console.log(id, 'passed', Object.keys(runners))
  }
  if (process.env.WAZUH_RESULTS)
    writeFileSync(
      process.env.WAZUH_RESULTS,
      JSON.stringify({ version: 'Wazuh Manager 4.12.0', recorded: new Date(), results }, null, 2),
    )
} catch (err) {
  console.error(
    'Wazuh check failed during',
    phase,
    err.code ?? err.name,
    err.stack
      ?.split('\n')
      .find((x) => x.trim().startsWith('at '))
      ?.slice(-100),
    err.message?.match(/(Main|Community) \w+ (unexpected result|failed)/)?.[0] ?? '',
  )
  process.exitCode = 1
} finally {
  if (container && /^[0-9a-f]{64}$/.test(container)) docker('rm', '-f', container)
  if (network) docker('network', 'rm', network)
  rmSync(temp, { recursive: true, force: true, maxRetries: 4 })
}
