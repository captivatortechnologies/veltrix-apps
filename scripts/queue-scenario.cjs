// Child of check-queue-recovery.mjs. Each edition runs in its own process.
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { createRequire } = require('node:module')
const { setTimeout: delay } = require('node:timers/promises')
const { VX_SERVER: server, VX_APP: app, VX_TOKEN: token, VX_PORT: port, VX_EDITION: edition } = process.env
assert.ok(server && app && token && port && edition)
for (const key of ['DATABASE_URL', 'DATABASE_URL_VL', 'REDIS_URL'])
  assert.equal(new URL(process.env[key]).hostname, '127.0.0.1')
const req = createRequire(join(server, 'package.json'))
req('ts-node').register({ transpileOnly: true, project: join(server, 'tsconfig.json') })
const core = (name) => req('./src/core/' + name)
const { JobRunner } = core('job-runner')
const { DeploymentOrchestrator } = core('pipeline-engine/deployment.orchestrator')
const { PipelineService } = core('pipeline-engine/pipeline.service')
const { DriftDetector } = core('pipeline-engine/drift-detector')
const db = new (req('@prisma/client').PrismaClient)()
const hostname = 'http://127.0.0.1:' + port
const appId = 'hashicorp-vault',
  configTypeId = 'policies'
const steps = []
const endpoint = hostname + '/v1/sys/policies/acl/sample'
async function policy(method = 'GET', text) {
  const res = await fetch(endpoint, {
    method,
    headers: { 'X-Vault-Token': token, 'Content-Type': 'application/json' },
    body: text && JSON.stringify({ policy: text }),
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
  })
  assert.ok(res.ok, method + ' policy ' + res.status)
  if (method === 'GET') return (await res.json()).data.policy
}
const api = Object.fromEntries(
  ['deploy', 'healthCheck', 'driftDetect', 'rollback', 'validate'].map((h) => [
    h,
    req(join(app, 'config-types/policies', h + '.ts')).default,
  ]),
)
let inject = false
const checks = []
const handlers = {
  ...api,
  async healthCheck(ctx) {
    if (inject) {
      inject = false
      await policy('DELETE')
      steps.push('Remove policy before health check')
    }
    return api.healthCheck(ctx)
  },
  async driftDetect(ctx) {
    checks.push(ctx.component.id)
    return api.driftDetect(ctx)
  },
}
const simulation = new Map()
const get = (slug, id) =>
  simulation.get(slug + '/' + id) ?? (slug === appId && id === configTypeId ? handlers : null)
const enqueue = async (queue, data) => {
  await runner.enqueue(queue, data)
}
const redis = edition === 'Main' ? new (req('ioredis'))(process.env.REDIS_URL) : null
const lock = redis && new (req('./src/lib/distributed-lock').DistributedLock)(redis)
const pipeline = new PipelineService(db, get, enqueue, lock)
const runner = new JobRunner({
  redisUrl: process.env.REDIS_URL,
  db,
  deploymentOrchestrator: new DeploymentOrchestrator(db, get, enqueue),
  driftDetector: new DriftDetector(db, get),
})
const baseline = 'path "secret/data/sample" { capabilities = ["read"] }'
const changed = 'path "secret/data/sample" { capabilities = ["deny"] }'
async function main() {
  const customerId = (
    await (edition === 'Main' ? db.customer : db.organization).create({ data: { name: 'QA' } })
  ).id
  const roleId = (await db.role.create({ data: { customerId, name: 'QA' } })).id
  const userId = (
    await db.user.create({ data: { email: 'qa@example.test', customerId, roleId, isPlatformAdmin: true } })
  ).id
  const environmentId = (await db.tag.create({ data: { name: 'QA', customerId } })).id
  await db.environmentPolicy.create({
    data: { customerId, tagId: environmentId, appId, autoRollbackOnError: true, errorRateThreshold: 0 },
  })
  const common = { name: 'Vault', description: 'QA', vendor: 'QA', category: 'QA' }
  const toolId = (await db.tool.create({ data: common })).id
  const installed = await db.app.create({
    data: { ...common, appId, manifestPath: 'manifest.yaml', version: '1' },
  })
  await db.appConfigurationType.create({
    data: {
      appId: installed.id,
      configTypeId,
      name: 'QA',
      templatePath: 'qa',
      componentTypes: ['vault-cluster'],
    },
  })
  const credentialId = (
    await db.credential.create({
      data: { customerId, toolId, name: 'QA', username: 'qa', password: '', apiToken: token },
    })
  ).id
  const component = await db.component.create({
    data: { customerId, toolId, hostname, port, type: ['vault-cluster'], credentialId },
  })
  await db.component.create({
    data: { customerId, toolId, hostname: 'http://127.0.0.1:1', port: '1', type: ['unrelated'] },
  })
  const otherEnv = await db.tag.create({ data: { customerId, name: 'Unrelated environment' } })
  await db.componentTag.create({ data: { componentId: component.id, tagId: environmentId } })
  const offTarget = await db.component.create({
    data: { customerId, toolId, hostname: 'http://127.0.0.1:3', port: '3', type: ['vault-cluster'] },
  })
  await db.componentTag.create({ data: { componentId: offTarget.id, tagId: otherEnv.id } })
  const canvas = await db.configurationCanvas.create({
    data: {
      customerId,
      createdById: userId,
      toolType: appId,
      entityType: configTypeId,
      status: 'APPROVED',
      name: 'QA',
      version: 1,
      sections: {
        create: {
          name: 'sample',
          fields: {
            create: Object.entries({ name: 'sample', policy: baseline }).map(([key, value]) => ({
              key,
              label: key,
              value,
              fieldType: 'text',
            })),
          },
        },
      },
    },
    include: { sections: { include: { fields: true } } },
  })
  await db.configurationCanvasHistory.create({
    data: {
      canvasId: canvas.id,
      userId,
      version: 1,
      action: 'APPROVED',
      snapshot: JSON.parse(JSON.stringify(canvas)),
    },
  })
  await runner.initialize()
  async function wait(id, status) {
    for (let i = 0; i < 120; i++) {
      const row = await db.deployment.findUniqueOrThrow({ where: { id } })
      if (row.status === status) return row
      if (row.status === 'FAILED' && (status !== 'ROLLED_BACK' || i > 25)) break
      await delay(120)
    }
    throw Error(
      'Expected ' +
        status +
        ' ' +
        JSON.stringify(
          await db.deploymentLog.findMany({ where: { deploymentId: id }, select: { message: true } }),
        ),
    )
  }
  async function drift(count) {
    const before = checks.length
    const last = (await db.configurationCanvas.findUnique({ where: { id: canvas.id } })).lastDriftCheckAt
    await runner.enqueue('pipeline-drift-detect', { customerId, environmentId })
    for (let i = 0; i < 100; i++) {
      await delay(100)
      const row = await db.configurationCanvas.findUnique({ where: { id: canvas.id } })
      if (row.lastDriftCheckAt && (!last || row.lastDriftCheckAt > last)) {
        assert.equal(row.lastDriftCheckError, null)
        assert.deepEqual(checks.slice(before), [component.id])
        assert.equal(await db.driftRecord.count({ where: { canvasId: canvas.id, isResolved: false } }), count)
        return
      }
    }
    throw Error('No drift result')
  }
  const deploy = () => pipeline.deploy(canvas.id, environmentId, userId, 'DIRECT')
  const first = await deploy()
  assert.equal((await wait(first, 'SUCCEEDED')).healthScore, 100)
  assert.equal(await policy(), baseline)
  steps.push('Deploy and verify health')
  await policy('POST', changed)
  await drift(1)
  steps.push('Detect manual change on the correct target')
  inject = true
  const failed = await deploy()
  const recovered = await wait(failed, 'ROLLED_BACK')
  assert.ok(recovered.healthScore < 100)
  assert.equal(await policy(), changed)
  await wait(first, 'SUCCEEDED')
  steps.push('Auto-rollback restores the prior vendor value')
  const repaired = await deploy()
  await wait(repaired, 'SUCCEEDED')
  assert.equal(await policy(), baseline)
  await drift(0)
  steps.push('Redeploy and verify drift cleared')
  const undo = await pipeline.rollback(repaired, userId, 'Verify recovery')
  await wait(undo, 'ROLLED_BACK')
  assert.equal(await policy(), changed)
  await drift(1)
  steps.push('Manual rollback and renewed drift detection')
  if (process.env.VX_MATRIX) await matrix(customerId, userId, toolId)
  console.log('EVIDENCE ' + JSON.stringify({ edition, appId, configTypeId, steps }))
}
main()
  .finally(async () => {
    await runner.shutdown()
    redis?.disconnect()
    await db.$disconnect()
  })
  .then(
    () => process.exit(0),
    (e) => {
      console.error(e)
      process.exit(1)
    },
  )

// Exercise the platform across every catalog ID. These test doubles never
// use vendor credentials. Their results must stay separate from live runs.
async function matrix(customerId, userId, toolId) {
  const { records, failures } = JSON.parse(require('node:fs').readFileSync(process.env.VX_MATRIX, 'utf8'))
  assert.deepEqual(failures, [])
  assert.ok(records.length && new Set(records.map((r) => r.id)).size === records.length)
  const environmentId = (await db.tag.create({ data: { name: 'Queue simulation', customerId } })).id
  await db.environmentPolicy.create({
    data: { customerId, tagId: environmentId, appId: '', autoRollbackOnError: true, errorRateThreshold: 0 },
  })
  const target = await db.component.create({
    data: { customerId, toolId, hostname: 'http://127.0.0.1:2', port: '2', type: ['simulated'] },
  })
  const finished = []
  const observed = new Set()
  let repaired = false
  const exportsById = new Map()
  const samples = {
    'security-onion/soc-users': [{ email: 'qa@example.invalid', action: 'enable' }, { action: 'disable' }],
    'security-onion/zeek-config': [{ logType: 'dns', action: 'disable' }, { action: 'enable' }],
    'security-onion/suricata-rules': [{ sid: 12345, action: 'enable' }, { action: 'disable' }],
    'security-onion/firewall-access': [
      { group: 'analyst', host: '192.0.2.1', action: 'include' },
      { action: 'exclude' },
    ],
    'cortex-xdr/hash-exceptions': [
      { hash: 'a'.repeat(64), list_type: 'allowlist' },
      { list_type: 'blocklist' },
    ],
    'microsoft-entra-id/terms-of-use-agreements': [
      { name: 'Demo', viewingBeforeAcceptanceRequired: true, perDeviceAcceptanceRequired: false },
      { perDeviceAcceptanceRequired: true },
    ],
  }
  const pending = records.slice()
  for (const slug of new Set(records.map((r) => r.id.split('/')[0]))) {
    const data = {
      appId: slug,
      name: slug,
      description: 'QA',
      vendor: 'QA',
      category: 'QA',
      manifestPath: 'manifest.yaml',
      version: '1',
    }
    const app = await db.app.upsert({ where: { appId: slug }, create: data, update: {} })
    for (const { id } of records.filter((r) => r.id.startsWith(slug + '/'))) {
      const configTypeId = id.slice(slug.length + 1)
      await db.appConfigurationType.upsert({
        where: { appId_configTypeId: { appId: app.id, configTypeId } },
        create: { appId: app.id, configTypeId, name: id, templatePath: 'qa', componentTypes: ['simulated'] },
        update: { componentTypes: ['simulated'] },
      })
    }
  }
  async function worker() {
    while (pending.length) {
      const { id } = pending.shift()
      const [slug, type] = id.split('/')
      const canvas = await db.configurationCanvas.create({
        data: {
          name: id,
          customerId,
          createdById: userId,
          toolType: slug,
          entityType: type,
          version: 1,
          status: 'APPROVED',
        },
      })
      const history = await db.configurationCanvasHistory.create({
        data: {
          canvasId: canvas.id,
          userId,
          version: 1,
          action: 'APPROVED',
          snapshot: { sections: [{ name: id, fields: samples[id]?.[0] ?? { setting: 'baseline' } }] },
        },
      })
      // Seed an older known-good version so scheduled verification can still
      // examine it after the next write fails and the worker undoes it.
      const deployed = await db.deployment.create({
        data: {
          canvasId: canvas.id,
          historyId: history.id,
          appId: slug,
          customerId,
          environmentId,
          triggeredById: userId,
          status: 'SUCCEEDED',
          startedAt: new Date(Date.now() - 60000),
          completedAt: new Date(Date.now() - 30000),
        },
      })
      if (samples[id])
        exportsById.set(id, {
          deploymentId: deployed.id,
          appId: slug,
          configTypeId: type,
          customerId,
          environmentId,
          canvasId: canvas.id,
          componentId: target.id,
          targetHostname: target.hostname,
        })
      const sequence = []
      let state = 'before'
      function check(ctx) {
        assert.equal(ctx.component.id, target.id)
        assert.equal(ctx.appId + '/' + ctx.configTypeId, id)
        assert.equal(ctx.canvas.canvasId, canvas.id)
      }
      simulation.set(id, {
        async driftDetect(ctx) {
          check(ctx)
          assert.equal(ctx.deployedConfig.items[0].fields.setting, 'baseline')
          assert.equal(state, 'before')
          assert.ok(!observed.has(id))
          observed.add(id)
          return repaired
            ? { hasDrift: false, diffs: [] }
            : {
                hasDrift: true,
                diffs: [
                  {
                    field: 'setting',
                    expected: 'baseline',
                    actual: state,
                    severity: 'warning',
                  },
                ],
              }
        },
        async deploy(ctx) {
          check(ctx)
          sequence.push('write')
          const rollbackData = { id, prior: state }
          state = 'after'
          return { success: true, rollbackData, message: 'Simulation' }
        },
        async healthCheck(ctx) {
          check(ctx)
          sequence.push('unhealthy')
          return {
            healthy: false,
            score: 0,
            checks: [{ name: 'simulation', passed: false, message: 'Injected unhealthy target' }],
          }
        },
        async rollback(ctx) {
          check(ctx)
          assert.equal(ctx.rollbackData.id, id)
          assert.equal(state, 'after')
          state = ctx.rollbackData.prior
          sequence.push('undo')
          return { success: true, message: 'Restored' }
        },
      })
      const deploymentId = await pipeline.deploy(canvas.id, environmentId, userId, 'DIRECT')
      for (let attempt = 0; attempt < 160; attempt++) {
        await delay(45)
        const run = await db.deployment.findUniqueOrThrow({
          where: { id: deploymentId },
          select: { status: true, healthScore: true, canvas: { select: { status: true } } },
        })
        if (run.status !== 'ROLLED_BACK') continue
        assert.equal(run.healthScore, 0)
        assert.equal(run.canvas.status, 'ROLLED_BACK')
        assert.deepEqual(sequence, ['write', 'unhealthy', 'undo'])
        assert.equal(state, 'before')
        finished.push(id)
        if (finished.length % 200 === 0) console.log('Matrix ' + edition + ' ' + finished.length)
        break
      }
      assert.ok(
        finished.includes(id),
        'Queue failed ' +
          id +
          ' ' +
          JSON.stringify(
            await db.deploymentLog.findMany({ where: { deploymentId }, select: { message: true } }),
          ),
      )
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  assert.equal(finished.length, records.length)
  const received = new Map()
  const feeds = new Map()
  const token = require('node:crypto').randomUUID()
  const http = require('node:http')
  const feed = http.createServer((request, response) => {
    const id = request.url.slice(1)
    if (!feeds.has(id) || request.method !== 'GET' || request.headers.authorization !== 'Bearer ' + token) {
      response.writeHead(403).end()
      return
    }
    received.set(id, (received.get(id) || 0) + 1)
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ ...feeds.get(id), observedAt: new Date().toISOString() }))
  })
  await new Promise((resolve, reject) => feed.once('error', reject).listen(0, '127.0.0.1', resolve))
  const wire = {
    'soc-users': (v) => ({ email: v.email, enabled: v.action === 'enable' }),
    'suricata-rules': (v) => ({ sid: v.sid, enabled: v.action === 'enable' }),
    'zeek-config': (v) => ({ logType: v.logType, enabled: v.action === 'enable' }),
    'firewall-access': (v) => ({ group: v.group, host: v.host, included: v.action === 'include' }),
    'hash-exceptions': (v) => ({
      sha256: v.hash,
      allowlisted: v.list_type === 'allowlist',
      blocklisted: v.list_type === 'blocklist',
    }),
    'terms-of-use-agreements': (v) => ({
      displayName: v.name,
      isViewingBeforeAcceptanceRequired: v.viewingBeforeAcceptanceRequired,
      isPerDeviceAcceptanceRequired: v.perDeviceAcceptanceRequired,
    }),
  }
  for (const [id, { deploymentId, ...scope }] of exportsById) {
    const profile = join(
      process.env.VELTRIX_DRIFT_COLLECTOR_DIR,
      [customerId, environmentId, scope.canvasId, target.id].join('.'),
    )
    const url = 'http://127.0.0.1:' + feed.address().port + '/' + id
    require('node:fs').writeFileSync(
      profile + '.json',
      JSON.stringify({ ...scope, source: 'feed', auth: 'bearer', url }),
    )
    require('node:fs').writeFileSync(profile + '.token', token, { mode: 0o600 })
  }
  const queueName = 'pipeline-drift-detect'
  const { Queue } = req('bullmq')
  const { redisConnectionFromUrl } = core('job-runner')
  const monitor = new Queue(queueName, { connection: redisConnectionFromUrl(process.env.REDIS_URL) })
  try {
    for (const cleared of [false, true]) {
      repaired = cleared
      observed.clear()
      for (const [id, scope] of exportsById) {
        const [base, change] = samples[id]
        const { deploymentId, ...targetScope } = scope
        feeds.set(id, {
          ...targetScope,
          complete: true,
          items: [wire[scope.configTypeId](cleared ? base : { ...base, ...change })],
        })
      }
      const job = await monitor.getJob(await runner.enqueue(queueName, { customerId, environmentId }))
      for (let retry = 0; retry < 500; retry++) {
        const state = await job.getState()
        if (state === 'completed' || state === 'failed') break
        await delay(300)
      }
      assert.equal(await job.getState(), 'completed', 'Drift job did not complete')
      const { latestCollectorChecks } = core('pipeline-engine/collector-checks')
      const checks = await latestCollectorChecks(db, customerId)
      assert.equal(checks.length, exportsById.size)
      assert.deepEqual(await latestCollectorChecks(db, 'another-tenant'), [])
      for (const result of checks) {
        assert.ok(exportsById.has(result.key))
        assert.equal(result.source, 'feed')
        assert.equal(result.state, cleared ? 'matched' : 'changed')
      }
      assert.equal(observed.size + exportsById.size, records.length)
      for (const [id, scope] of exportsById) {
        assert.equal(received.get(id), cleared ? 2 : 1, 'Expected a fresh collector read for ' + id)
        const incident = await db.driftRecord.findFirstOrThrow({
          where: { canvasId: scope.canvasId, environmentId, isResolved: cleared },
        })
        assert.equal(incident.diffs.length, 1)
        assert.match(incident.diffs[0].field, /^Export /)
        assert.equal(incident.diffs[0].actual, String(Object.values(samples[id][1])[0]))
      }
      assert.equal(
        await db.driftRecord.count({ where: { customerId, environmentId, isResolved: cleared } }),
        records.length,
      )
      console.log(
        'Matrix ' + edition + ' ' + records.length + (cleared ? ' verified clear' : ' changes recorded'),
      )
    }
  } finally {
    feed.close()
    await monitor.close()
  }
  console.log('COLLECTOR_IDS ' + JSON.stringify([...received.keys()].sort()))
  console.log('EXPORT_IDS ' + JSON.stringify([...exportsById.keys()].sort()))
  console.log('MATRIX_IDS ' + JSON.stringify(finished.sort()))
}
