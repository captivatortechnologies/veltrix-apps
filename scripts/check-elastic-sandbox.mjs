// Local integration suite for the Elasticsearch-backed Elastic Security handlers.
// Use a clean official Windows ZIP. No remote hosts or existing credentials accepted.
import { build } from 'esbuild'
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { cpSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'

const dir = fileURLToPath(new URL('../apps/elastic-security/', import.meta.url))
const dist = process.env.ELASTICSEARCH_DIST
assert.ok(
  dist && process.platform === 'win32',
  'Set ELASTICSEARCH_DIST to a clean Windows Elasticsearch distribution',
)
const temp = mkdtempSync(join(tmpdir(), 'vx-es-'))
const home = join(temp, 'es')
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SYSTEMROOT|TEMP|TMP|USERPROFILE|COMSPEC|PROGRAMFILES|WINDIR|PATHEXT)$/i.test(k),
  ),
)
const password = randomUUID()
const auth = 'Basic ' + Buffer.from('elastic:' + password).toString('base64')
let server, kibana
try {
  for (const folder of ['bin', 'config', 'lib', 'modules', 'plugins'])
    cpSync(join(dist, folder), join(home, folder), { recursive: true })
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise((done) => socket.close(done))
  const base = 'http://127.0.0.1:' + port
  writeFileSync(
    join(home, 'config/elasticsearch.yml'),
    [
      'cluster.name: veltrix-' + randomUUID(),
      'discovery.type: single-node',
      'network.host: 127.0.0.1',
      'http.port: ' + port,
      'transport.port: 0',
      'xpack.security.enabled: true',
      'xpack.security.autoconfiguration.enabled: false',
      'ingest.geoip.downloader.enabled: false',
      'xpack.security.http.ssl.enabled: false',
      'xpack.security.transport.ssl.enabled: false',
    ].join('\n') + '\n',
  )
  const opts = {
    cwd: home,
    env: {
      ...env,
      ES_JAVA_HOME: join(dist, 'jdk'),
      ES_JAVA_OPTS: '-Xms768m -Xmx768m -XX:ActiveProcessorCount=3',
    },
    windowsHide: true,
  }
  const setup = spawnSync(
    'cmd.exe',
    ['/d', '/c', 'bin\\elasticsearch-keystore.bat', 'add', '-x', '-f', 'bootstrap.password'],
    { ...opts, input: password + '\r\n', encoding: 'utf8' },
  )
  assert.equal(setup.status, 0, setup.stderr.replaceAll(password, '[redacted]'))
  server = spawn('cmd.exe', ['/d', '/c', 'bin\\elasticsearch.bat'], {
    ...opts,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  let log = '',
    startError,
    ready = false
  server.on('error', (e) => {
    startError = e
  })
  const collect = (b) => {
    log = (log + b.toString()).slice(-3000)
    ready ||= log.includes('] started {')
  }
  server.stdout.on('data', collect)
  server.stderr.on('data', collect)
  const request = async (path, method = 'GET', body) =>
    fetch(base + path, {
      method,
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
  let info
  for (let i = 0; i < 150 && !startError && server.exitCode === null; i++) {
    if (ready) {
      const res = await request('/').catch(() => null)
      if (res?.ok) {
        info = await res.json()
        break
      }
    }
    await delay(1000)
  }
  if (startError) throw startError
  assert.ok(
    info?.version?.number && server.exitCode === null,
    log.replaceAll(password, '[redacted]').slice(-1300),
  )
  console.log('Elasticsearch', info.version.number)
  const healthy = await request('/_cluster/health?wait_for_status=yellow&timeout=15s')
  assert.ok(healthy.ok)
  const ui = process.env.KIBANA_DIST && (await startKibana(process.env.KIBANA_DIST, base, request))
  await exercise({ request, port, base, version: info.version.number, ui })
} finally {
  if (kibana?.pid && kibana.exitCode === null) {
    const end = once(kibana, 'exit')
    kibana.kill()
    await end
  }
  if (server?.pid && server.exitCode === null) {
    const ended = once(server, 'exit')
    spawnSync('taskkill.exe', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true })
    await ended
  }
  await delay(1600)
  rmSync(temp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 })
}

async function startKibana(dist, base, request) {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  const url = 'http://127.0.0.1:' + port
  const system = randomUUID()
  assert.ok((await request('/_security/user/kibana_system/_password', 'POST', { password: system })).ok)
  const config = join(temp, 'kibana.yml')
  writeFileSync(
    config,
    JSON.stringify({
      'server.host': '127.0.0.1',
      'server.port': port,
      'path.data': join(temp, 'kbn-data'),
      'elasticsearch.hosts': [base],
      'elasticsearch.username': 'kibana_system',
      'elasticsearch.password': system,
      'telemetry.enabled': false,
      'xpack.fleet.isAirGapped': true,
      'xpack.encryptedSavedObjects.encryptionKey': randomUUID(),
      'xpack.security.encryptionKey': randomUUID(),
      'xpack.reporting.encryptionKey': randomUUID(),
      'newsfeed.enabled': false,
      'map.includeElasticMapsService': false,
    }),
  )
  kibana = spawn(
    join(dist, 'node/default/node.exe'),
    ['node_modules/@kbn/cli/kibana/dist', '--config', config],
    {
      cwd: dist,
      windowsHide: true,
      env: {
        ...env,
        NODE_ENV: 'production',
        ELASTIC_APM_ACTIVE: 'false',
        NODE_OPTIONS: '--no-warnings --max-http-header-size=65536 --dns-result-order=ipv4first',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let log = ''
  const collect = (data) => {
    log = (log + data).slice(-15000)
  }
  kibana.stdout.on('data', collect)
  kibana.stderr.on('data', collect)
  for (let i = 0; i < 720 && kibana.exitCode === null; i++) {
    if (i && i % 30 === 0)
      console.log('Waiting for Kibana', i, log.match(/\[(?:INFO |WARN |ERROR)\]\[[^\]]+\]/g)?.at(-1))
    const status = await fetch(url + '/api/status', {
      headers: { Authorization: auth },
      redirect: 'error',
      signal: AbortSignal.timeout(2500),
    }).catch(() => null)
    if (status?.ok && (await status.json()).version?.number) {
      // A fresh Kibana space has no value list streams until initialized.
      // Set these up on this process's disposable space only.
      const lists = await fetch(url + '/api/lists/index', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
        headers: { Authorization: auth, 'kbn-xsrf': 'true', 'elastic-api-version': '2023-10-31' },
      })
      assert.ok(lists.ok, 'List initialization failed with HTTP ' + lists.status)
      console.log('Kibana ready')
      return { url, port }
    }
    await delay(1000)
  }
  throw Error('Kibana unavailable ' + log.replaceAll(system, '[redacted]').replaceAll(password, '[redacted]'))
}

async function exercise({ request, port, base, version, ui }) {
  const id = 'veltrix-qa'
  const kibanaCases = {
    spaces: { id, name: 'QA Space' },
    'detection-rules': {
      rule_id: id,
      name: 'QA rule',
      enabled: false,
      ruleJson: JSON.stringify({
        type: 'query',
        language: 'kuery',
        query: 'event.code:4688',
        description: 'QA rule',
        risk_score: 47,
        severity: 'medium',
      }),
    },
    'exception-lists': { list_id: id, name: 'QA list', description: 'QA exceptions' },
    'value-lists': { id, name: 'QA values', description: 'QA keywords', type: 'keyword' },
    tags: { id, name: 'QA label', color: '#2244BB' },
    'timeline-templates': { templateTimelineId: randomUUID(), title: 'QA timeline' },
  }
  const cases = {
    ...(ui ? kibanaCases : {}),
    'ilm-policies': {
      name: id,
      policyJson: JSON.stringify({ phases: { delete: { min_age: '90d', actions: { delete: {} } } } }),
    },
    'ingest-pipelines': {
      id,
      description: 'QA baseline',
      processorsJson: JSON.stringify([{ set: { field: 'qa', value: 'sample' } }]),
    },
    'component-templates': {
      name: id,
      templateJson: JSON.stringify({ mappings: { properties: { team: { type: 'keyword' } } } }),
    },
    roles: { name: id, cluster: 'monitor' },
    'role-mappings': {
      name: id,
      enabled: true,
      roles: id,
      rulesJson: JSON.stringify({ field: { username: 'qa-only' } }),
    },
    transforms: {
      transformId: id,
      enabled: false,
      sourceIndex: 'qa-source',
      destIndex: 'qa-results',
      definitionJson: JSON.stringify({
        pivot: {
          group_by: { team: { terms: { field: 'team' } } },
          aggregations: { total: { sum: { field: 'amount' } } },
        },
      }),
    },
    'ml-jobs': {
      jobId: id,
      enabled: false,
      analysisConfigJson: JSON.stringify({ bucket_span: '15m', detectors: [{ function: 'count' }] }),
      dataDescriptionJson: JSON.stringify({ time_field: 'timestamp' }),
      datafeedIndices: 'qa-source',
    },
  }
  const paths = {
    'ilm-policies': '/_ilm/policy/',
    'ingest-pipelines': '/_ingest/pipeline/',
    'component-templates': '/_component_template/',
    roles: '/_security/role/',
    'role-mappings': '/_security/role_mapping/',
    transforms: '/_transform/',
    'ml-jobs': '/_ml/anomaly_detectors/',
  }
  const results = [],
    undo = []
  const names = ['validate', 'deploy', 'driftDetect', 'healthCheck', 'rollback']
  const imports = Object.keys(cases).flatMap((id, i) =>
    names.map((h) => 'export {default as ' + h + i + '} from "./config-types/' + id + '/' + h + '.ts"'),
  )
  const out = join(temp, 'handlers.cjs')
  await build({
    stdin: { contents: imports.join('\n'), resolveDir: dir },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: out,
  })
  const api = createRequire(import.meta.url)(out)
  const checkRunners = await prepareRunners('elastic-security', cases, dir, temp)
  const create = await request('/qa-source', 'PUT', {
    settings: { number_of_replicas: 0 },
    mappings: {
      properties: { timestamp: { type: 'date' }, team: { type: 'keyword' }, amount: { type: 'double' } },
    },
  })
  assert.ok(create.ok, 'Creating local source index')
  for (const [i, [type, fields]] of Object.entries(cases).entries()) {
    const steps = [],
      result = { id: 'elastic-security/' + type, steps, ok: true }
    results.push(result)
    const items = [{ name: 'QA', id: 'sample', fields }],
      canvas = { canvasId: 'test', id: 'test', version: 1, items, sections: items }
    const isKibana = Object.hasOwn(kibanaCases, type)
    const target = isKibana ? ui.url : base
    const ctx = {
      component: {
        id: 'test',
        toolId: 'elastic-security',
        hostname: target,
        port: String(isKibana ? ui.port : port),
        type: ['elastic-deployment'],
      },
      credential: { username: 'elastic', password },
      connectivity: { httpsUrl: target },
      settings: { elasticsearch_url: base },
      canvas,
      deployedConfig: canvas,
    }
    const call = (handler, extra = {}) => api[handler + i]({ ...ctx, ...extra })
    const check = (label, ok, msg) => {
      assert.ok(ok, label + ' failed ' + (msg || ''))
      steps.push(label)
    }
    const fail = (e) => {
      process.exitCode = 1
      result.ok = false
      result.error ??= e.message
        .replaceAll(password, '[redacted]')
        .replaceAll(auth, '[redacted]')
        .slice(0, 320)
      console.log(type, result.error)
    }
    const path = paths[type] + id
    try {
      const valid = await call('validate')
      check('Validate', valid.valid, JSON.stringify(valid.errors))
      if (!isKibana) {
        const prior = await request(path)
        assert.equal(prior.status, 404, 'Preflight HTTP ' + prior.status)
      }
      const deployed = await call('deploy')
      if (
        type === 'ml-jobs' &&
        !deployed.success &&
        deployed.message.includes('license is non-compliant for [ml]')
      ) {
        assert.equal((await request(path)).status, 404, 'ML job state must still be absent')
        result.ok = false
        result.blocked = 'ml-license'
        console.log('ML jobs blocked by the local license. No job created.')
        continue
      }
      if (deployed.rollbackData)
        undo.push(async () => {
          try {
            const back = await call('rollback', { rollbackData: deployed.rollbackData })
            check('Roll back', back.success, back.message)
            if (isKibana) {
              const after = await call('driftDetect')
              check(
                'Verify removal',
                after.checked !== false && after.diffs.some((d) => d.actual === 'missing'),
                JSON.stringify(after.diffs),
              )
            } else check('Verify restoration', (await request(path)).status === 404)
          } catch (e) {
            fail(e)
          }
        })
      check('Deploy', deployed.success && !!deployed.rollbackData, deployed.message)
      if (!isKibana) check('Read back', (await request(path)).ok)
      const health = await call('healthCheck')
      check('Health', health.healthy && health.score === 100, JSON.stringify(health.checks))
      const match = await call('driftDetect')
      check(
        isKibana ? 'Read back' : 'Compare deployed fields',
        match.checked !== false && !match.hasDrift,
        JSON.stringify(match.diffs),
      )
      result.runners = await checkRunners(type, ctx)
      console.log(type, 'checked')
      if (type === 'ingest-pipelines') {
        const current = (await (await request(path)).json())[id]
        check(
          'Manual change',
          (await request(path, 'PUT', { processors: current.processors, description: 'Manual edit' })).ok,
        )
        const drift = await call('driftDetect')
        check('Drift detected', drift.hasDrift && drift.diffs.length > 0)
        result.driftRunners = await checkRunners(type, ctx, true)
        check(
          'Recover',
          (await call('deploy')).success &&
            (await (await request(path)).json())[id].description === 'QA baseline',
        )
      }
    } catch (e) {
      fail(e)
    }
  }
  for (const restore of undo.reverse()) await restore()
  console.log(
    'Passed',
    results.filter((r) => r.ok).length,
    'of',
    results.length,
    'Blocked',
    results.filter((r) => r.blocked).length,
  )
  if (process.env.ELASTICSEARCH_RESULTS)
    writeFileSync(
      process.env.ELASTICSEARCH_RESULTS,
      JSON.stringify({ version, recorded: new Date().toISOString(), results }, null, 2),
    )
}
