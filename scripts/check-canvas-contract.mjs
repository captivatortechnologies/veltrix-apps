// Run with node scripts/check-canvas-contract.mjs ../Veltrix ../veltrix-community
// Exercise the real editor adapter, request serializer and server request schemas
// offline. No database, browser session or vendor credentials are used.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import yaml from 'js-yaml'

const apps = fileURLToPath(new URL('../apps/', import.meta.url))
const read = path => yaml.load(readFileSync(path, 'utf8'))
const catalog = []
for (const folder of readdirSync(apps, { withFileTypes: true })) {
  if (!folder.isDirectory() || folder.name.startsWith('.')) continue
  const dir = join(apps, folder.name)
  const manifest = read(join(dir, 'manifest.yaml'))
  for (const type of manifest.pipeline?.configurationTypes ?? []) {
    catalog.push({ app: manifest.id, type, template: read(join(dir, type.canvasTemplate)),
      defaults: type.defaultConfig ? read(join(dir, type.defaultConfig)) : undefined })
  }
}

async function loadPlatform(root) {
  const bundle = await build({
    absWorkingDir: root, bundle: true, write: false, platform: 'node', format: 'esm',
    stdin: { resolveDir: root, contents: `
      export * from './client/src/pages/apps/canvasTemplate.ts'
      export * from './client/src/components/shared/ConfigurationCanvas/api/configurationCanvasApi.ts'
      export * from './client/src/components/shared/ConfigurationCanvas/utils/validationUtils.ts'
      export * from './client/src/components/shared/ConfigurationCanvas/utils/prepareTemplateImport.ts'
      export * from './client/src/components/shared/ConfigurationCanvas/utils/exportUtils.ts'
      export * from './server/src/module/configuration-canvas/configuration-canvas.schema.ts'
    ` },
    plugins: [{ name: 'offline', setup(builder) {
      builder.onResolve({ filter: /^(@\/config|@prisma\/client)$/ }, args => ({ path: args.path, namespace: 'stub' }))
      // Neither request includes a status. Avoid needing a generated Prisma client.
      builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
        contents: "export const API_URL = '/local', ConfigCanvasStatus = { DRAFT: 'DRAFT' }",
      }))
    } }],
  })
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
}

const roots = process.argv.slice(2)
assert(roots.length, 'Pass one or more platform repository paths')
globalThis.localStorage = globalThis.sessionStorage = { getItem: () => null }
globalThis.document = { cookie: '' }
const lists = new Set(['multiselect', 'remote-multiselect', 'files', 'tags', 'keyvalue'])
for (const root of roots) {
  const platform = await loadPlatform(resolve(root))
  const api = platform.configurationCanvasApi
  globalThis.fetch = async (_, { method, body }) => {
    assert(['POST', 'PUT'].includes(method))
    const schema = method === 'POST' ? platform.CreateConfigurationCanvasSchema : platform.UpdateConfigurationCanvasSchema
    const parsed = schema.safeParse(JSON.parse(body))
    if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues[0]))
    return { ok: true, json: () => parsed.data }
  }
  let failures = 0
  let count = 0
  for (const { app, type, template, defaults } of catalog) {
    try {
      const sections = platform.canvasTemplateToItems(template, defaults)
      const spec = platform.resolveItemSpec(template)
      assert(sections.length >= spec.minItems && sections.length <= (spec.maxItems ?? Infinity))
      const fields = sections.flatMap(section => section.fields)
      count += fields.length
      assert(fields.length)
      for (const field of fields) {
        if (lists.has(field.type)) assert(Array.isArray(field.value), field.key + ' must be a list')
        if (field.type === 'select' && field.value !== '') {
          assert(field.options.some(option => String(option.value) === String(field.value)), field.key + ' unavailable option')
        }
      }
      const checks = platform.validateSections(sections)
      for (const issue of checks.errors) {
        const field = fields.find(f => f.id === issue.fieldId)
        assert(field && platform.isRequiredValueMissing(field), issue.message)
      }
      const file = platform.getExportContent(sections, 'json', { name: type.name, toolType: app, entityType: type.id })
      const imported = platform.prepareTemplateImport(JSON.parse(file).sections, sections, {
        ...spec, createItem: seed => platform.makeCanvasItem(template, { defaults, seed }),
      })
      for (const [i, section] of sections.entries()) {
        assert.equal(imported[i].id, section.id)
        assert.deepEqual(imported[i].fields.map(f => f.value), section.fields.map(f => f.value))
      }
      const created = await api.create({ name: type.name, toolType: app, entityType: type.id }, sections)
      const restored = platform.applyTemplateFieldMeta(api.sectionsFromApi(created.sections), template)
      const updated = await api.update('sample', { name: 'Edited' }, restored)
      assert.deepEqual(updated.sections, created.sections)
      for (const [i, section] of sections.entries()) {
        assert.equal(updated.sections[i].id, section.id)
        assert.deepEqual(updated.sections[i].fields.map(f => f.value), section.fields.map(f => f.value))
      }
    } catch (error) {
      console.error(app + '/' + type.id, error.message.slice(0, 200))
      failures++
    }
  }
  console.log(root, new Set(catalog.map(entry => entry.app)).size, 'apps,', catalog.length, 'templates,', count, 'fields,', failures, 'failures')
  if (failures) process.exitCode = 1
}
