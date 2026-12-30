// Check the metadata used to render, search and navigate the individual app editors.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = fileURLToPath(new URL('../apps/', import.meta.url))
const load = file => yaml.load(fs.readFileSync(file, 'utf8'))
const issues = []
let apps = 0
let editors = 0
let fields = 0

for (const folder of fs.readdirSync(root)) {
  const file = path.join(root, folder, 'manifest.yaml')
  if (!fs.existsSync(file)) continue
  const manifest = load(file)
  apps++
  for (const type of manifest.pipeline?.configurationTypes ?? []) {
    const template = load(path.join(root, folder, type.canvasTemplate))
    const location = manifest.id + '/' + type.id
    const item = template.item
    const inputs = [...(item?.fields ?? []), ...(item?.groups ?? template.sections ?? []).flatMap(group => group.fields ?? [])]
    editors++
    fields += inputs.length
    if (!type.name?.trim() || !inputs.length) issues.push(location + ' needs a title and fields')
    const keys = new Set()
    for (const field of inputs) {
      const id = location + '/' + field.key
      if (!field.key?.trim() || !field.label?.trim()) issues.push(id + ' needs a key and visible label')
      if (item && keys.has(field.key)) issues.push(id + ' appears more than once in this item')
      keys.add(field.key)
      if (field.fieldType === 'select' && !field.options?.length && !field.optionsSource) {
        issues.push(id + ' has no choices or option source')
      }
      if ((field.key === item?.identityField || field.fieldType === 'password') && !field.helpText?.trim()) {
        issues.push(id + ' needs guidance for the person filling in the form')
      }
    }
    if (item?.identityField && !keys.has(item.identityField)) issues.push(location + ' has an unknown identity field')
  }
}

console.log(`Checked ${apps} apps, ${editors} editors and ${fields} fields. Found ${issues.length} issues.`)
if (issues.length) {
  console.error(issues.join('\n'))
  process.exitCode = 1
}
