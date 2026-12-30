// Cross-check operations actually reached by the isolated trace, separately from HTTP route counts.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const report = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'))
const apps = fileURLToPath(new URL('../apps/', import.meta.url))
const cache = resolve(process.env.API_SPEC_DIR || join(tmpdir(), 'veltrix-api-specs'))
mkdirSync(cache, { recursive: true })
const sources = {
  gmp: 'https://docs.greenbone.net/API/GMP/gmp-22.7.html',
  grpc: 'https://raw.githubusercontent.com/Velocidex/velociraptor/v0.77.6/api/proto/api.proto',
  blocked:
    'https://learn.microsoft.com/en-us/graph/api/termsofusecontainer-list-agreements?view=graph-rest-1.0',
}
const docs = {}
for (const [kind, url] of Object.entries(sources)) {
  const file = join(cache, 'transport-' + kind)
  if (!process.argv.includes('--cached')) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' })
    assert.equal(response.status, 200)
    writeFileSync(file, await response.text())
  }
  docs[kind] = readFileSync(file, 'utf8')
}
const migration = readFileSync(join(apps, 'cloud-governance/migrations/001_initial.sql'), 'utf8')
const permissions = docs.blocked.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
const totals = { http: 0, grpc: 0, gmp: 0, database: 0, blocked: 0 }
const actual = new Set()
for (const app of report.apps) {
  assert(!actual.has(app.id))
  actual.add(app.id)
  const manifest = yaml.load(readFileSync(join(apps, app.id, 'manifest.yaml'), 'utf8'))
  const ids = manifest.pipeline.configurationTypes.map((t) => t.id)
  const observed = new Set(app.routes.flatMap((r) => r.configs))
  assert.equal(observed.size, app.traced)
  totals.http += observed.size
  for (const row of app.nonHttp) {
    assert(!observed.has(row.configTypeId), 'Duplicate coverage ' + app.id + '/' + row.configTypeId)
    observed.add(row.configTypeId)
    const operations = row.operation.split(', ')
    switch (row.transport) {
      case 'gmp':
        assert.equal(app.id, 'greenbone')
        assert(operations.includes('get_version') && operations.some((k) => k !== 'get_version'))
        for (const command of operations)
          assert(docs.gmp.includes('href="#command_' + command + '"'), command)
        break
      case 'grpc':
        assert.equal(app.id, 'velociraptor')
        assert.equal(row.operation, '/proto.API/Query')
        assert.match(docs.grpc, /package proto;/)
        assert.match(
          docs.grpc,
          /service API \{[\s\S]*?rpc Query\(VQLCollectorArgs\) returns \(stream VQLResponse\)/,
        )
        break
      case 'database':
        assert.equal(app.id, 'cloud-governance')
        for (const op of operations) {
          assert.match(op, /^SELECT cgov_[a-z_]+$/)
          assert(migration.includes('CREATE TABLE IF NOT EXISTS ' + op.slice(7) + ' ('))
        }
        break
      case 'blocked':
        assert.equal(app.id + '/' + row.configTypeId, 'microsoft-entra-id/terms-of-use-agreements')
        assert.match(permissions, /Agreement\.Read\.All.{0,160}Application Not supported\. Not supported\./i)
        break
      default:
        throw Error('Unexpected transport for ' + app.id)
    }
    totals[row.transport]++
  }
  assert.deepEqual([...observed].sort(), ids.sort(), app.id)
}
console.log('Verified configuration coverage', actual.size, 'apps', totals)
