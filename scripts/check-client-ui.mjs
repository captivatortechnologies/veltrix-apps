#!/usr/bin/env node
// Ratchet for hand-rolled UI in app client code.
//
// App pages are meant to be composed from '@veltrixsecops/app-sdk/ui'. This
// counts the two things that bypass it, the `style` prop and raw `<table>`,
// per app, and fails when an app has more than its recorded baseline, so the
// numbers can only go down. Browser dialogs are rejected outright by the app
// validator (`veltrix validate`).
//
//   node scripts/check-client-ui.mjs            # check every app against the baseline
//   node scripts/check-client-ui.mjs --update   # rewrite the baseline (only ever lowers it)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const baselinePath = path.join(repoRoot, 'scripts', 'client-ui-baseline.json')
const SKIPPED_DIRS = new Set(['dist', 'node_modules', '__tests__'])
const PATTERNS = {
  inlineStyles: /\bstyle=\{/g,
  rawTables: /<table\b/g,
}

function clientFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : clientFiles(full)
    return /\.(tsx|jsx)$/.test(entry.name) ? [full] : []
  })
}

export function countClientUi(appDir) {
  const counts = { inlineStyles: 0, rawTables: 0 }
  for (const file of clientFiles(path.join(appDir, 'client'))) {
    const source = fs.readFileSync(file, 'utf8')
    for (const [key, pattern] of Object.entries(PATTERNS)) {
      counts[key] += (source.match(pattern) ?? []).length
    }
  }
  return counts
}

function appDirs() {
  const apps = fs
    .readdirSync(path.join(repoRoot, 'apps'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ id: entry.name, dir: path.join(repoRoot, 'apps', entry.name) }))
  return [...apps, { id: '_template', dir: path.join(repoRoot, '_template') }]
}

function main() {
  const update = process.argv.includes('--update')
  const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : {}
  const next = {}
  const failures = []

  for (const { id, dir } of appDirs()) {
    const counts = countClientUi(dir)
    const allowed = baseline[id] ?? { inlineStyles: 0, rawTables: 0 }
    for (const key of Object.keys(PATTERNS)) {
      if (counts[key] > allowed[key] && !(update && baseline[id] === undefined)) {
        failures.push(`${id}: ${key} ${counts[key]} (baseline ${allowed[key]})`)
      }
    }
    if (counts.inlineStyles > 0 || counts.rawTables > 0) next[id] = counts
  }

  if (failures.length > 0) {
    console.error('Hand-rolled UI increased. Use the components in @veltrixsecops/app-sdk/ui instead:')
    for (const failure of failures) console.error(`  ✖ ${failure}`)
    process.exit(1)
  }

  if (update) {
    fs.writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`)
    console.log(`baseline written: ${Object.keys(next).length} app(s) with hand-rolled UI`)
    return
  }

  const lowered = Object.keys(baseline).filter(
    (id) => !next[id] || next[id].inlineStyles < baseline[id].inlineStyles || next[id].rawTables < baseline[id].rawTables,
  )
  if (lowered.length > 0) {
    console.log(`improved, run with --update to lower the baseline: ${lowered.join(', ')}`)
  }
  console.log(`client UI check passed: ${Object.keys(next).length} app(s) still have hand-rolled UI`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
