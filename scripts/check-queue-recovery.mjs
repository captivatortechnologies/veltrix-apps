// End-to-end queue checks using only fresh, loopback-bound instances.
// Run from veltrix-apps. No pre-existing DB, Redis or Vault URL is accepted.
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const host = '127.0.0.1'
const { PG_BIN, REDIS_BIN, VAULT_BIN, VELTRIX_MAIN_DIR, VELTRIX_COMMUNITY_DIR } = process.env
assert.ok(PG_BIN && REDIS_BIN && VAULT_BIN && VELTRIX_MAIN_DIR && VELTRIX_COMMUNITY_DIR)
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(PATH|SYSTEMROOT|TEMP|TMP|HOME|USERPROFILE|COMSPEC|PROGRAMFILES|WINDIR|PATHEXT)$/i.test(k),
  ),
)
async function port() {
  const sock = createServer().listen(0, host)
  await once(sock, 'listening')
  const value = sock.address().port
  await new Promise((done) => sock.close(done))
  return value
}
const reports = []
for (const [edition, root] of [
  ['Main', VELTRIX_MAIN_DIR],
  ['Community', VELTRIX_COMMUNITY_DIR],
]) {
  const cwd = mkdtempSync(join(tmpdir(), 'veltrix-queue-'))
  const pg = join(cwd, 'pg')
  const opts = { cwd, env, windowsHide: true }
  const exec = (bin, args, settings = opts) => {
    const run = spawnSync(bin, args, { ...settings, encoding: 'utf8', timeout: 60000 })
    assert.equal(run.status, 0, run.error?.message || run.stderr || run.stdout || bin)
  }
  const services = []
  const start = (bin, args, patch = {}) => {
    const proc = spawn(bin, args, { ...opts, env: { ...env, ...patch }, stdio: ['ignore', 'pipe', 'pipe'] })
    services.push(proc)
    proc.stdout.resume()
    proc.stderr.resume()
    return proc
  }
  const token = randomUUID(),
    password = randomUUID(),
    redisKey = randomUUID()
  const [pgPort, redisPort, vaultPort] = await Promise.all([port(), port(), port()])
  const server = resolve(root, 'server')
  const req = createRequire(join(server, 'package.json'))
  const url = 'postgresql://qa:' + password + '@' + host + ':' + pgPort + '/postgres'
  const vars = {
    ...env,
    NODE_ENV: 'test',
    DATABASE_URL: url,
    DATABASE_URL_VL: url,
    REDIS_URL: 'redis://:' + redisKey + '@' + host + ':' + redisPort,
    JWT_SECRET: randomUUID(),
    JWT_REFRESH_SECRET: randomUUID(),
    COOKIE_SECRET: randomUUID(),
    ENCRYPTION_KEY: randomUUID().replaceAll('-', ''),
  }
  let pgStarted = false
  try {
    console.log('Preparing', edition)
    writeFileSync(join(cwd, 'pw'), password)
    exec(join(PG_BIN, 'initdb'), [
      '-D',
      pg,
      '-U',
      'qa',
      '-A',
      'scram-sha-256',
      '--pwfile=pw',
      '--encoding=UTF8',
      '--locale=C',
    ])
    exec(
      join(PG_BIN, 'pg_ctl'),
      ['-D', pg, '-l', 'pg.log', '-o', '-h ' + host + ' -p ' + pgPort, '-w', 'start'],
      { ...opts, stdio: 'ignore' },
    )
    pgStarted = true
    writeFileSync(
      join(cwd, 'redis.conf'),
      ['bind ' + host, 'port ' + redisPort, 'requirepass ' + redisKey, 'save ""', 'appendonly no'].join(
        '\n',
      ) + '\n',
    )
    start(REDIS_BIN, ['redis.conf'])
    start(
      VAULT_BIN,
      ['server', '-dev', '-dev-no-store-token', '-dev-listen-address=' + host + ':' + vaultPort],
      { VAULT_DEV_ROOT_TOKEN_ID: token, VAULT_DISABLE_MLOCK: 'true', CHECKPOINT_DISABLE: '1' },
    )
    exec(
      process.execPath,
      [
        req.resolve('prisma/build/index.js'),
        'db',
        'push',
        '--schema',
        join(server, 'prisma/schema.prisma'),
        '--skip-generate',
      ],
      { ...opts, env: vars },
    )
    assert.ok(
      services.every((p) => p.exitCode === null),
      'Disposable server did not start',
    )
    const child = spawn(process.execPath, [resolve('scripts/queue-scenario.cjs')], {
      ...opts,
      env: {
        ...vars,
        VX_EDITION: edition,
        VELTRIX_DRIFT_COLLECTOR_DIR: cwd,
        VX_SERVER: server,
        VX_PORT: String(vaultPort),
        VX_TOKEN: token,
        VX_APP: resolve('apps/hashicorp-vault'),
        VX_MATRIX: process.env.QUEUE_CATALOG && resolve(process.env.QUEUE_CATALOG),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 600000,
    })
    let output = ''
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (data) => {
        output += data
      })
    child.stdout.on('data', (data) => {
      const progress = data
        .toString()
        .match(/^Matrix (Main|Community) [0-9]+(?: changes recorded| verified clear)?$/m)
      if (progress) console.log(progress[0])
    })
    const [code] = await once(child, 'close')
    console.log(
      output
        .replaceAll(token, '[token]')
        .replaceAll(password, '[password]')
        .replaceAll(redisKey, '[redis]')
        .replace(/^COLLECTOR_IDS .+$/gm, '')
        .replace(/^EXPORT_IDS .+$/gm, '')
        .replace(/^MATRIX_IDS .+$/gm, '')
        .slice(-2400),
    )
    assert.equal(code, 0, edition + ' queue scenario failed')
    const report = JSON.parse(output.match(/^EVIDENCE (.+)$/m)[1])
    if (process.env.QUEUE_CATALOG)
      report.simulatedRecovery = JSON.parse(output.match(/^MATRIX_IDS (.+)$/m)[1])
    if (report.simulatedRecovery)
      report.simulatedCollectors = JSON.parse(output.match(/^COLLECTOR_IDS (.+)$/m)[1])
    if (report.simulatedRecovery) report.simulatedExports = JSON.parse(output.match(/^EXPORT_IDS (.+)$/m)[1])
    if (report.simulatedRecovery) report.simulatedDriftCount = report.simulatedRecovery.length
    reports.push(report)
  } finally {
    for (const proc of services.reverse())
      if (proc.pid && proc.exitCode === null && !proc.signalCode) {
        const end = once(proc, 'exit')
        proc.kill()
        await end
      }
    if (pgStarted) exec(join(PG_BIN, 'pg_ctl'), ['-D', pg, '-m', 'fast', '-w', 'stop'])
    // On Windows pg_ctl can report a clean shutdown just before the
    // postmaster releases its data directory. Allow the final handles to close.
    if (process.platform === 'win32') await delay(2000)
    rmSync(cwd, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 })
  }
}
if (process.env.QUEUE_RESULTS)
  writeFileSync(process.env.QUEUE_RESULTS, JSON.stringify({ recorded: new Date(), reports }, null, 2))
