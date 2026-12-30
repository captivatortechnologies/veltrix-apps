// Local disposable server only. No existing credentials, clients or vendor tenant.
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer, connect } from 'node:net'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import yaml from 'js-yaml'
import { prepareRunners } from './vendor-runners.mjs'

const exe = process.env.VELOCIRAPTOR_BIN
assert.ok(exe && process.env.VELOCIRAPTOR_RESULTS)
const temp = mkdtempSync(join(tmpdir(), 'vx-velociraptor-'))
const dir = resolve('apps/velociraptor')
const req = createRequire(import.meta.url)
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SYSTEMROOT|TEMP|TMP|HOME|USERPROFILE|COMSPEC|PROGRAMFILES|WINDIR|PATHEXT)$/i.test(k),
  ),
)
const opts = { cwd: temp, env, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }
const host = '127.0.0.1'
async function port() {
  const s = createServer()
  s.listen(0, host)
  await once(s, 'listening')
  const p = s.address().port
  s.close()
  return p
}
let server,
  client,
  phase = 'configuration'
const steps = []
try {
  const config = yaml.load(execFileSync(exe, ['config', 'generate'], opts))
  const version = 'Velociraptor ' + config.version.version
  console.log(version)
  for (const key of ['API', 'Frontend', 'GUI', 'Monitoring']) {
    config[key].bind_address = host
    config[key].bind_port = await port()
  }
  config.Frontend.hostname = host
  config.Client.server_urls = ['https://' + host + ':' + config.Frontend.bind_port + '/']
  config.GUI.public_url = 'https://' + host + ':' + config.GUI.bind_port + '/app/index.html'
  config.Datastore.location = config.Datastore.filestore_directory = join(temp, 'data')
  config.Logging.output_directory = join(temp, 'logs')
  const file = join(temp, 'server.yaml'),
    bundle = join(temp, 'client.yaml')
  writeFileSync(file, yaml.dump(config), { mode: 0o600 })
  phase = 'client creation'
  execFileSync(
    exe,
    ['--config', file, 'config', 'api_client', '--name', 'sandbox', '--role', 'administrator,api', bundle],
    opts,
  )
  const pem = readFileSync(bundle, 'utf8')
  const address = host + ':' + config.API.bind_port
  assert.ok(yaml.load(pem).api_connection_string === address)
  phase = 'server startup'
  server = spawn(exe, ['--config', file, 'frontend'], { ...opts, stdio: 'ignore' })

  for (let i = 0; i < 100; i++) {
    assert.equal(server.exitCode, null)
    const s = connect(config.API.bind_port, host)
    try {
      await once(s, 'connect')
      break
    } catch {
      await delay(150)
    } finally {
      s.destroy()
    }
  }
  phase = 'handler build'
  const id = 'server-metadata'
  const items = [
    {
      name: 'server',
      fields: {
        scope: 'server',
        metadata: { VeltrixExisting: 'after', VeltrixAdded: "Team's label \\ sample\nline 2" },
      },
    },
  ]
  const canvas = { items, sections: items }
  const ctx = {
    component: { id: 'local', hostname: host, port: String(config.API.bind_port) },
    canvas,
    deployedConfig: canvas,
    credential: { apiToken: pem },
    settings: { vql_timeout_seconds: 10 },
  }
  const names = ['validate', 'deploy', 'healthCheck', 'driftDetect', 'rollback']
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    entryPoints: [...names, '_shared'].map((h) => join(dir, 'config-types', id, h + '.ts')),
    outdir: join(temp, 'handlers'),
  })
  const handler = (h) => req(join(temp, 'handlers', h + '.js'))
  const shared = handler('_shared')
  phase = 'connection'
  client = await shared.buildClient(ctx.component, ctx.credential, null, ctx.settings)
  const get = async () => shared.readServerMetadata(await client.runVQL(shared.GET_SERVER_METADATA_VQL))
  const put = async (data) => client.runVQL(shared.serverSetMetadataVQL(data))
  phase = 'initial read'
  await get()
  phase = 'seed'
  await put({ VeltrixUnmanaged: 'untouched', VeltrixExisting: 'before' })
  const before = await get()
  assert.equal(before.VeltrixExisting, 'before')
  const run = async (h, extra = {}) => handler(h).default({ ...ctx, ...extra })
  phase = 'validation'
  assert.ok((await run('validate')).valid)
  steps.push('Validate')
  phase = 'deploy'
  const deployed = await run('deploy')
  assert.ok(deployed.success)
  steps.push('Deploy')
  phase = 'read back'
  assert.deepEqual(await get(), { ...before, ...items[0].fields.metadata })
  steps.push('Read back')
  phase = 'health'
  assert.ok((await run('healthCheck')).healthy)
  steps.push('Health')
  phase = 'runners'
  const check = await prepareRunners(
    'velociraptor',
    { [id]: true, 'custom-artifacts': true, 'server-monitoring': true, 'client-monitoring': true, 'client-labels': true, 'third-party-tools': true, 'users-acls': true, secrets: true },
    dir,
    temp,
  )
  const runners = await check(id, ctx)
  steps.push('Verify clean')
  phase = 'drift'
  await put({ VeltrixExisting: 'changed' })
  const drift = await run('driftDetect')
  assert.ok(drift.hasDrift && drift.diffs.length === 1)
  const driftRunners = await check(id, ctx, true)
  steps.push('Detect change')
  phase = 'rollback'
  const result = await run('rollback', { rollbackData: deployed.rollbackData })
  assert.ok(result.success)
  steps.push('Roll back')
  phase = 'restoration'
  assert.deepEqual(await get(), before)
  steps.push('Verify restoration')
  const results = [{ id: 'velociraptor/' + id, ok: true, steps, runners, driftRunners }]
  phase = 'artifact setup'
  const kind = 'custom-artifacts'
  const name = 'Custom.Veltrix.Check'
  const definition =
    'name: ' + name + '\ntype: SERVER\nsources:\n  - query: SELECT 1 AS Sample FROM scope()\n'
  const entries = [{ name, fields: { name, type: 'SERVER', definition } }]
  const state = { items: entries, sections: entries }
  const context = { ...ctx, canvas: state, deployedConfig: state }
  const out = join(temp, 'artifacts')
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    entryPoints: names.map((h) => join(dir, 'config-types', kind, h + '.ts')),
    outdir: out,
  })
  const invoke = (h, extra = {}) => req(join(out, h + '.js')).default({ ...context, ...extra })
  const list = () => client.runVQL("SELECT * FROM artifact_definitions(names=['" + name + "'])")
  const evidence = []
  phase = 'artifact validate'
  assert.ok((await invoke('validate')).valid)
  evidence.push('Validate')
  assert.equal((await list()).length, 0)
  phase = 'artifact deploy'
  const write = await invoke('deploy')
  assert.ok(write.success)
  evidence.push('Deploy')
  phase = 'artifact read'
  const rows = await list()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].raw.trim(), definition.trim())
  evidence.push('Read back')
  phase = 'artifact health'
  assert.ok((await invoke('healthCheck')).healthy)
  evidence.push('Health')
  phase = 'artifact runners'
  const artRunners = await check(kind, context)
  evidence.push('Verify clean')
  phase = 'artifact drift'
  await client.runVQL(
    "SELECT artifact_set(definition='" + definition.replace('SELECT 1', 'SELECT 2') + "') FROM scope()",
  )
  assert.equal((await list())[0].raw.trim(), definition.replace('SELECT 1', 'SELECT 2').trim())
  const artDrift = await check(kind, context, true)
  evidence.push('Detect change')
  phase = 'artifact rollback'
  assert.ok((await invoke('rollback', { rollbackData: write.rollbackData })).success)
  evidence.push('Roll back')
  assert.equal((await list()).length, 0)
  evidence.push('Verify removal')
  phase = 'artifact update and restore'
  const previous = definition.replace('SELECT 1', 'SELECT 3')
  await client.runVQL("SELECT artifact_set(definition='" + previous + "') FROM scope()")
  const updated = await invoke('deploy')
  assert.ok(updated.success)
  assert.equal((await list())[0].raw.trim(), definition.trim())
  assert.ok((await invoke('rollback', { rollbackData: updated.rollbackData })).success)
  assert.equal((await list())[0].raw.trim(), previous.trim())
  evidence.push('Verify restoration')
  results.push({
    id: 'velociraptor/' + kind,
    ok: true,
    steps: evidence,
    runners: artRunners,
    driftRunners: artDrift,
  })
  phase = 'monitor setup'
  const monitoring = 'server-monitoring'
  const eventName = 'Custom.Veltrix.SampleEvent'
  const eventYaml =
    'name: ' + eventName + '\ntype: SERVER_EVENT\nsources:\n  - query: SELECT 1 AS Sample FROM scope()\n'
  await client.runVQL("SELECT artifact_set(definition='" + eventYaml + "') FROM scope()")
  const monitorRead = async () =>
    (await client.runVQL('SELECT get_server_monitoring() AS config FROM scope()'))[0].config
  const baseline = await monitorRead()
  assert.ok(Array.isArray(baseline.artifacts))
  const target = [...baseline.artifacts, eventName]
  const monitorItems = [
    { name: 'server', fields: { scope: 'server', enabled: true, artifacts: target.join(',') } },
  ]
  const monitorCanvas = { items: monitorItems, sections: monitorItems }
  const monitorCtx = { ...ctx, canvas: monitorCanvas, deployedConfig: monitorCanvas }
  const monitorDir = join(temp, 'monitor')
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    entryPoints: names.map((h) => join(dir, 'config-types', monitoring, h + '.ts')),
    outdir: monitorDir,
  })
  const call = (h, extra = {}) => req(join(monitorDir, h + '.js')).default({ ...monitorCtx, ...extra })
  phase = 'monitor validate'
  assert.ok((await call('validate')).valid)
  phase = 'monitor deploy'
  const saved = await call('deploy')
  assert.ok(saved.success)
  assert.deepEqual((await monitorRead()).artifacts, target)
  assert.ok((await call('healthCheck')).healthy)
  phase = 'monitor runner'
  const monitorRunners = await check(monitoring, monitorCtx)
  phase = 'monitor drift'
  await client.runVQL(
    "SELECT set_server_monitoring(value=parse_json(data='" + JSON.stringify(baseline) + "')) FROM scope()",
  )
  const monitorDrift = await check(monitoring, monitorCtx, true)
  phase = 'monitor rollback'
  assert.ok((await call('deploy')).success)
  assert.deepEqual((await monitorRead()).artifacts, target)
  assert.ok((await call('rollback', { rollbackData: saved.rollbackData })).success)
  assert.deepEqual(await monitorRead(), baseline)
  results.push({
    id: 'velociraptor/' + monitoring,
    ok: true,
    steps: [
      'Validate',
      'Deploy',
      'Read back',
      'Health',
      'Verify clean',
      'Detect change',
      'Roll back',
      'Verify restoration',
    ],
    runners: monitorRunners,
    driftRunners: monitorDrift,
  })
  phase = 'client monitoring setup'
  const clientKind = 'client-monitoring'
  const clientDir = join(temp, 'client-monitoring')
  const clientItems = [
    { name: 'Sample', fields: { label: 'VeltrixSandbox', enabled: true, artifacts: 'Generic.Client.Stats' } },
  ]
  const cc = { items: clientItems, sections: clientItems }
  const clientCtx = { ...ctx, canvas: cc, deployedConfig: cc }
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    entryPoints: names.map((h) => join(dir, 'config-types', clientKind, h + '.ts')),
    outdir: clientDir,
  })
  const perform = (h, extra = {}) => req(join(clientDir, h + '.js')).default({ ...clientCtx, ...extra })
  const clientRead = async () => {
    const data = (await client.runVQL('SELECT get_client_monitoring() AS config FROM scope()'))[0].config
    delete data.version
    delete data.client_message
    for (const group of [data.artifacts, ...(data.label_events ?? []).map((r) => r.artifacts)])
      delete group.compiled_collector_args
    return data
  }
  const original = await clientRead()
  assert.ok(original.artifacts.artifacts.includes('Generic.Client.Stats'))
  phase = 'client validation'
  assert.ok((await perform('validate')).valid)
  phase = 'client deploy'
  const applied = await perform('deploy')
  assert.ok(applied.success)
  const configured = await clientRead()
  assert.deepEqual(
    configured.label_events.find((row) => row.label === 'VeltrixSandbox').artifacts.artifacts,
    ['Generic.Client.Stats'],
  )
  assert.deepEqual(configured.artifacts.artifacts, original.artifacts.artifacts)
  assert.ok((await perform('healthCheck')).healthy)
  phase = 'client runners'
  const clientRunners = await check(clientKind, clientCtx)
  phase = 'client drift'
  await client.runVQL(
    "SELECT set_client_monitoring(value=parse_json(data='" + JSON.stringify(original) + "')) FROM scope()",
  )
  const clientDrift = await check(clientKind, clientCtx, true)
  phase = 'client rollback'
  assert.ok((await perform('deploy')).success)
  assert.ok((await perform('rollback', { rollbackData: applied.rollbackData })).success)
  assert.deepEqual(await clientRead(), original)
  results.push({
    id: 'velociraptor/' + clientKind,
    ok: true,
    steps: [
      'Validate',
      'Deploy',
      'Read back',
      'Health',
      'Verify clean',
      'Detect change',
      'Roll back',
      'Verify restoration',
    ],
    runners: clientRunners,
    driftRunners: clientDrift,
  })
  // Create an inventory record only. No endpoint agent is installed or contacted.
  phase = 'synthetic client'
  const [created] = await client.runVQL(
    "SELECT client_create(hostname='veltrix-sample') AS record FROM scope()",
  )
  const synthetic = created?.record?.client_id
  assert.match(synthetic, /^C\.[a-fA-F0-9]+$/)
  const label = 'VeltrixTest'
  const labelled = [{ name: label, fields: { label, enabled: true, clientIds: synthetic } }]
  const labelState = { items: labelled, sections: labelled }
  const labelCtx = { ...ctx, canvas: labelState, deployedConfig: labelState }
  const labelDir = join(temp, 'labels')
  await build({
    platform: 'node',
    format: 'cjs',
    bundle: true,
    entryPoints: names.map((h) => join(dir, 'config-types', 'client-labels', h + '.ts')),
    outdir: labelDir,
  })
  const labels = (h, extra = {}) => req(join(labelDir, h + '.js')).default({ ...labelCtx, ...extra })
  const verifyLabel = async (present) => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const matches = await client.runVQL("SELECT client_id FROM clients(search='label:VeltrixTest')")
      if (present ? matches.length === 1 && matches[0].client_id === synthetic : matches.length === 0) return
      await delay(200)
    }
    assert.fail('Unexpected inventory membership')
  }
  phase = 'label validate'
  assert.ok((await labels('validate')).valid)
  await verifyLabel(false)
  phase = 'label deploy'
  const savedLabel = await labels('deploy')
  assert.ok(savedLabel.success)
  phase = 'label read'
  await verifyLabel(true)
  assert.ok((await labels('healthCheck')).healthy)
  phase = 'label check'
  const labelRunners = await check('client-labels', labelCtx)
  phase = 'label drift'
  await client.runVQL("SELECT label(client_id='" + synthetic + "', labels=['VeltrixTest'], op='remove') FROM scope()")
  await verifyLabel(false)
  const labelDrift = await check('client-labels', labelCtx, true)
  assert.ok((await labels('deploy')).success)
  await verifyLabel(true)
  phase = 'label rollback'
  assert.ok((await labels('rollback', { rollbackData: savedLabel.rollbackData })).success)
  await verifyLabel(false)
  results.push({
    id: 'velociraptor/client-labels',
    ok: true,
    steps: ['Validate', 'Deploy', 'Read back', 'Health', 'Verify clean', 'Detect change', 'Roll back', 'Verify restoration'],
    runners: labelRunners,
    driftRunners: labelDrift,
  })
  // No binaries are downloaded. Only the metadata of a pre-existing, inert pin is updated.
  const tools = 'third-party-tools'
  const users = 'users-acls'
  const secrets = 'secrets'
  const toolPin = (char) => "SELECT inventory_add(tool='VXSample', version='1.0', url='https://example.invalid/sample', hash='" +
    char.repeat(64) + "', filename='sample.txt', serve_locally=FALSE) AS item FROM scope()"
  const toolRead = async () => (await client.runVQL("SELECT hash FROM inventory() WHERE name='VXSample'"))[0]?.hash
  const userRead = async () => (await client.runVQL("SELECT name, roles FROM gui_users() WHERE name='vxreader'"))[0]?.roles
  const secretRead = async () => (await client.runVQL("SELECT secrets FROM secrets() WHERE type_name='HTTP Secrets'"))[0]
    ?.secrets?.find((item) => item.name === 'vxlocal')?.users
  phase = 'seed tool pin'
  await client.runVQL(toolPin('a'))
  const exercises = [
    [tools, { tool: 'VXSample', version: '1.0', url: 'https://example.invalid/sample', filename: 'sample.txt',
      hash: 'b'.repeat(64), serveLocally: false }, toolRead, 'a'.repeat(64), 'b'.repeat(64), toolPin('c'), 'c'.repeat(64)],
    [users, { name: 'vxreader', roles: 'reader' }, userRead, undefined, ['reader'],
      "SELECT user_grant(user='vxreader', roles=['analyst']) AS updated FROM scope()", ['analyst']],
    [secrets, { name: 'vxlocal', type: 'HTTP Secrets', secretData: 'url: https://example.invalid', grantedUsers: 'sandbox' },
      secretRead, undefined, ['sandbox'],
      "SELECT secret_modify(name='vxlocal', type='HTTP Secrets', remove_users=['sandbox']) AS modified FROM scope()", []],
  ]
  for (const [configId, fields, readBack, prior, expected, change, altered] of exercises) {
    phase = configId + ' baseline'
    assert.deepEqual(await readBack(), prior)
    const entries = [{ name: fields.name ?? fields.tool, fields }]
    const canvas = { items: entries, sections: entries }
    const context = { ...ctx, canvas, deployedConfig: canvas }
    const destination = join(temp, configId)
    await build({
      platform: 'node', format: 'cjs', bundle: true,
      entryPoints: names.map((h) => join(dir, 'config-types', configId, h + '.ts')),
      outdir: destination,
    })
    const call = (h, extra = {}) => req(join(destination, h + '.js')).default({ ...context, ...extra })
    phase = configId + ' validation'
    assert.ok((await call('validate')).valid)
    phase = configId + ' deploy'
    const applied = await call('deploy')
    assert.ok(applied.success)
    phase = configId + ' read'
    assert.deepEqual(await readBack(), expected)
    assert.ok((await call('healthCheck')).healthy)
    phase = configId + ' runner'
    const runners = await check(configId, context)
    phase = configId + ' drift'
    await client.runVQL(change)
    assert.deepEqual(await readBack(), altered)
    const driftRunners = await check(configId, context, true)
    if (configId === users) {
      assert.equal((await call('rollback', { rollbackData: applied.rollbackData })).success, false)
      assert.deepEqual(await readBack(), altered)
      await client.runVQL("SELECT user_grant(user='vxreader', roles=['reader']) AS restored FROM scope()")
      assert.deepEqual(await readBack(), expected)
    }
    phase = configId + ' rollback'
    assert.ok((await call('rollback', { rollbackData: applied.rollbackData })).success)
    assert.deepEqual(await readBack(), prior)
    results.push({ id: 'velociraptor/' + configId, ok: true,
      steps: ['Validate', 'Deploy', 'Read back', ...(configId === secrets ? ['Verify grants only'] : []), 'Health',
        'Verify clean', 'Detect change', 'Roll back', prior ? 'Verify restoration' : 'Verify removal'],
      runners, driftRunners })
  }
  writeFileSync(
    process.env.VELOCIRAPTOR_RESULTS,
    JSON.stringify({ recorded: new Date(), version, results }, null, 2),
  )
  for (const item of results) console.log(item.id, item.steps.join(', '), Object.keys(item.runners))
} catch (err) {
  console.error('Failed during ' + phase, err.code ?? err.name)
  process.exitCode = 1
} finally {
  await client?.close()
  if (server && server.exitCode === null) {
    const done = once(server, 'exit')
    server.kill()
    await done
  }
  rmSync(temp, { recursive: true, force: true, maxRetries: 5 })
}
