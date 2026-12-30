// Use only a clean, unpacked distribution. This command never accepts a remote target.
import { build } from 'esbuild'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
import { cpSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { prepareRunners } from './vendor-runners.mjs'

const dir = fileURLToPath(new URL('../apps/sonarqube/', import.meta.url))
const dist = process.env.SONARQUBE_DIST
assert.ok(dist, 'Set SONARQUBE_DIST to a fresh SonarQube Community Build directory')
const temp = mkdtempSync(join(tmpdir(), 'veltrix-sonar-'))
const home = join(temp, 'server')
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SYSTEMROOT|TEMP|TMP|HOME|USERPROFILE|JAVA_HOME|COMSPEC|PROGRAMFILES|WINDIR)$/i.test(k),
  ),
)
const password = 'Test!' + randomUUID()
let server
try {
  for (const folder of ['lib', 'conf', 'extensions', 'web', 'elasticsearch'])
    cpSync(join(dist, folder), join(home, folder), { recursive: true })
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise((done) => socket.close(done))
  const base = 'http://127.0.0.1:' + port
  writeFileSync(
    join(home, 'conf/sonar.properties'),
    [
      'sonar.web.host=127.0.0.1',
      'sonar.web.port=' + port,
      'sonar.search.host=127.0.0.1',
      'sonar.search.port=0',
      'sonar.telemetry.enable=false',
      'sonar.updatecenter.activate=false',
      'sonar.web.javaAdditionalOpts=-XX:ActiveProcessorCount=3',
      'sonar.ce.javaAdditionalOpts=-XX:ActiveProcessorCount=2',
      'sonar.search.javaAdditionalOpts=-XX:ActiveProcessorCount=3',
    ].join('\n'),
  )
  const jar = readdirSync(join(home, 'lib')).find((f) => /^sonar-application-.*\.jar$/.test(f))
  let log = ''
  server = spawn(
    'java',
    [
      '-Djava.awt.headless=true',
      '--add-exports=java.base/jdk.internal.ref=ALL-UNNAMED',
      ...[
        'java.base/java.lang',
        'java.base/sun.nio.ch',
        'java.management/sun.management',
        'jdk.management/com.sun.management.internal',
      ].map((x) => '--add-opens=' + x + '=ALL-UNNAMED'),
      '-cp',
      join(home, 'lib', jar),
      'org.sonar.application.App',
    ],
    { cwd: home, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let startError
  server.on('error', (e) => {
    startError = e
  })
  const collect = (b) => {
    log = (log + b.toString()).slice(-2000)
  }
  server.stdout.on('data', collect)
  server.stderr.on('data', collect)
  const url = (path) => base + '/api/' + path
  const status = async () =>
    fetch(url('system/status'), { signal: AbortSignal.timeout(3000), redirect: 'error' })
      .then((r) => r.json())
      .catch(() => null)
  let info
  for (let i = 0; i < 240 && !startError && server.exitCode === null; i++) {
    info = await status()
    if (info?.status === 'UP' && log.includes('SonarQube is operational')) break
    await delay(1000)
  }
  if (startError) throw startError
  assert.ok(
    info?.status === 'UP' && server.exitCode === null && log.includes('SonarQube is operational'),
    log,
  )
  console.log('SonarQube', info.version)
  const admin = async (path, data, pass = password) => {
    const res = await fetch(url(path), {
      method: data ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Basic ' + Buffer.from('admin:' + pass).toString('base64') },
      body: data ? new URLSearchParams(data) : undefined,
    })
    assert.ok(res.ok, path + ' returned ' + res.status)
    const body = await res.text()
    return body ? JSON.parse(body) : {}
  }
  await admin('users/change_password', { login: 'admin', previousPassword: 'admin', password }, 'admin')
  if (process.env.SONARQUBE_ENDPOINTS) {
    const { webServices } = await admin('webservices/list?include_internals=true')
    const paths = Object.fromEntries(webServices.flatMap(({ path, actions }) =>
      actions.map(({ key, post, deprecatedSince, internal }) => [
        '/' + path + '/' + key, { [post ? 'post' : 'get']: { deprecated: Boolean(deprecatedSince), internal: Boolean(internal) } },
      ]),
    ))
    writeFileSync(process.env.SONARQUBE_ENDPOINTS, JSON.stringify({ version: info.version, paths }))
  }
  const { token } = await admin('user_tokens/generate', { name: 'veltrix-local' })
  assert.ok(token)
  await exercise({ admin, token, port, base, version: info.version })
} finally {
  if (server?.pid && server.exitCode === null) {
    const ended = once(server, 'exit')
    if (process.platform === 'win32')
      spawnSync('taskkill.exe', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true })
    else server.kill('SIGTERM')
    await ended
  }
  rmSync(temp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 })
}

async function exercise({ admin, token, port, base, version }) {
  const cases = {
    'quality-gates': { name: 'QA gate', conditions: 'new_coverage LT 80' },
    'quality-profiles': { name: 'QA profile', language: 'java' },
    'quality-profile-rule-overrides': {
      profileName: 'QA profile',
      language: 'java',
      ruleKey: 'java:S1067',
      severity: 'MAJOR',
    },
    webhooks: { name: 'QA hook', url: 'https://webhook.example.invalid/fixture' },
    'permission-templates': { name: 'QA template', description: 'Temporary test' },
    'global-settings': { key: 'sonar.core.serverBaseURL', value: base + '/sample' },
    'new-code-periods': { type: 'NUMBER_OF_DAYS', value: '21' },
    'global-permissions': { groupName: 'sonar-users', permissions: 'scan' },
    'alm-settings': {
      key: 'QA GitLab',
      almType: 'gitlab',
      url: base + '/gitlab',
      personalAccessToken: 'fixture-only',
    },
  }
  const getters = {
    'quality-gates': async () =>
      (await admin('qualitygates/list')).qualitygates.some((g) => g.name === 'QA gate'),
    'quality-profiles': async () =>
      (await admin('qualityprofiles/search?language=java')).profiles.some((p) => p.name === 'QA profile'),
    'quality-profile-rule-overrides': async () => {
      const profile = (await admin('qualityprofiles/search?language=java')).profiles.find(
        (p) => p.name === 'QA profile',
      )
      assert.ok(profile, 'QA profile missing')
      return (
        await admin(
          'rules/search?activation=true&rule_key=java%3AS1067&qprofile=' + encodeURIComponent(profile.key),
        )
      ).rules.some((r) => r.key === 'java:S1067')
    },
    webhooks: async () => (await admin('webhooks/list')).webhooks.some((w) => w.name === 'QA hook'),
    'permission-templates': async () =>
      (await admin('permissions/search_templates')).permissionTemplates.some((t) => t.name === 'QA template'),
    'global-settings': async () =>
      (await admin('settings/values?keys=sonar.core.serverBaseURL')).settings[0]?.value ?? null,
    'new-code-periods': async () => {
      const { type, value } = await admin('new_code_periods/show')
      return type + ' ' + (value ?? '')
    },
    'global-permissions': async () =>
      (await admin('permissions/groups')).groups
        .find((g) => g.name === 'sonar-users')
        ?.permissions?.sort()
        .join(',') ?? '',
    'alm-settings': async () =>
      (await admin('alm_settings/list_definitions')).gitlab.some((t) => t.key === 'QA GitLab'),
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
  const checkRunners = await prepareRunners('sonarqube', cases, dir, temp)
  for (const [i, [id, fields]] of Object.entries(cases).entries()) {
    const steps = [],
      result = { id: 'sonarqube/' + id, steps, ok: true }
    results.push(result)
    const items = [{ name: 'QA', id: 'sample', fields }],
      canvas = { canvasId: 'test', id: 'test', version: 1, items, sections: items }
    const ctx = {
      component: {
        id: 'test',
        toolId: 'sonarqube',
        hostname: '127.0.0.1',
        port: String(port),
        type: ['sonarqube-server'],
      },
      credential: { apiToken: token },
      connectivity: { httpsUrl: base },
      settings: {},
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
      result.error = e.message.replaceAll(token, '[redacted]').slice(0, 240)
      console.log(id, result.error)
    }
    try {
      const valid = await call('validate')
      check('Validate', valid.valid, JSON.stringify(valid.errors))
      const prior = await getters[id]()
      const deployed = await call('deploy')
      if (deployed.rollbackData)
        undo.push(async () => {
          try {
            const back = await call('rollback', { rollbackData: deployed.rollbackData })
            check('Roll back', back.success, back.message)
            check('Verify restoration', (await getters[id]()) === prior)
          } catch (e) {
            fail(e)
          }
        })
      check('Deploy', deployed.success && !!deployed.rollbackData, deployed.message)
      const after = await getters[id]()
      check('Read back', after !== prior, 'prior ' + prior + ' after ' + after)
      const health = await call('healthCheck')
      check('Health', health.healthy && health.score === 100, JSON.stringify(health.checks))
      const match = await call('driftDetect')
      check(
        'Compare deployed fields',
        match.checked !== false && !match.hasDrift,
        JSON.stringify(match.diffs),
      )
      result.runners = await checkRunners(id, ctx)
      if (id === 'global-settings') {
        await admin('settings/set', { key: fields.key, value: base + '/manual' })
        check('Manual change', (await getters[id]()) === base + '/manual')
        const drift = await call('driftDetect')
        check('Drift detected', drift.hasDrift && drift.diffs.length > 0)
        result.driftRunners = await checkRunners(id, ctx, true)
        check('Recover', (await call('deploy')).success && (await getters[id]()) === fields.value)
      }
    } catch (e) {
      fail(e)
    }
  }
  for (const restore of undo.reverse()) await restore()
  console.log('Passed', results.filter((r) => r.ok).length, 'of', results.length)
  if (process.env.SONARQUBE_RESULTS)
    writeFileSync(
      process.env.SONARQUBE_RESULTS,
      JSON.stringify({ version, recorded: new Date().toISOString(), results }, null, 2),
    )
}
