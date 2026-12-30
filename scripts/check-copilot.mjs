// Run from veltrix-apps with node scripts/check-copilot.mjs ../Veltrix ../veltrix-community
// Offline only. Every template exercises the same change projection used before provider calls.
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = fileURLToPath(new URL('../apps/', import.meta.url))
const load = file => yaml.load(readFileSync(file, 'utf8'))
const editions = process.argv.slice(2)
assert.ok(editions.length, 'Provide at least one Veltrix checkout')
const templates = []
for (const folder of readdirSync(root, { withFileTypes: true })) {
  if (!folder.isDirectory()) continue
  const dir = resolve(root, folder.name)
  const manifest = load(resolve(dir, 'manifest.yaml'))
  assert.equal(manifest.id, folder.name)
  const types = manifest.pipeline?.configurationTypes ?? []
  assert.ok(types.length, manifest.id)
  for (const type of types) {
    const template = load(resolve(dir, type.canvasTemplate))
    const fields = [
      ...(template.item?.fields ?? []),
      ...(template.item?.groups ?? template.sections ?? []).flatMap(group => group.fields ?? []),
    ]
    assert.ok(fields.length, manifest.id + '/' + type.id)
    templates.push({ app: manifest.id, type: type.id, fields })
  }
}

for (const edition of editions) {
  const file = resolve(edition, 'server/src/core/copilot/context.ts')
  // Only import the pure comparison functions. No database or vendor access.
  const result = await build({
    stdin: { contents: 'export { historicalDiff } from "./context"', resolveDir: resolve(file, '..') },
    bundle: true, format: 'esm', write: false, platform: 'node', treeShaking: true,
    plugins: [{ name: 'no-io', setup(builder) {
      builder.onResolve({ filter: /^(?:@prisma\/client|\.\.\/\.\.\/db|\.\.\/pipeline-engine\/relationships)$/ },
        args => ({ path: args.path, external: true, sideEffects: false }))
    } }],
  })
  const { historicalDiff } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))
  let tested = 0
  for (const {app,type,fields} of templates) {
    for (const {key} of fields) {
      const sentinel = 'PRIVATE_TEST_VALUE'
      const change = historicalDiff({ oldValue: { [sentinel]: { [key]: null } },
        newValue: { [sentinel]: { [key]: sentinel } } })
      const label = app + '/' + type + '/' + key
      assert.equal(change.count, 1, label)
      assert.equal(change.fields[0].change, 'modified', label)
      assert.ok(!JSON.stringify(change).includes(sentinel), label)
      tested++
    }
  }
  console.log(basename(resolve(edition)), new Set(templates.map(t => t.app)).size, 'apps,', templates.length, 'templates,', tested, 'field checks passed')
}
