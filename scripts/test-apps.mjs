#!/usr/bin/env node
// =============================================================================
// Run the apps' __tests__ for real.
//
// App tests are TypeScript and each app is bundled independently, so there is no
// installed runner that can execute them directly — which meant they only ever
// got typechecked. A test that compiles but never runs asserts nothing, so this
// bundles each test file with esbuild (the same bundler that packages a handler
// for the platform) and hands the result to node:test.
//
//   node scripts/test-apps.mjs             # every app
//   node scripts/test-apps.mjs splunk-cloud
// =============================================================================

import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, mkdir, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'

const only = process.argv.slice(2)

const patterns = [
  'apps/*/config-types/*/__tests__/*.test.ts',
  'apps/*/lib/__tests__/*.test.ts',
  'apps/*/infra/**/__tests__/*.test.ts',
  'apps/*/server/__tests__/*.test.ts',
]

// node:fs/promises `glob` is Node 22+, but CI/runtime target Node 20 — expand
// the patterns ourselves against a recursive listing of apps/. Supports `*`
// (one path segment), `**/` (zero or more segments) and `**` (any).
function globToRegExp(pattern) {
  let re = '^'
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        i++
        if (pattern[i + 1] === '/') {
          i++
          re += '(?:[^/]+/)*' // **/ across zero or more path segments
        } else {
          re += '.*' // ** across any characters
        }
      } else {
        re += '[^/]*' // * within a single path segment
      }
    } else if ('.+^${}()|[]\\'.includes(c)) {
      re += `\\${c}` // escape regex specials
    } else {
      re += c
    }
  }
  return new RegExp(`${re}$`)
}

const regexes = patterns.map(globToRegExp)
let listing = []
try {
  // Installed dependencies can contain millions of entries and unrelated test suites.
  async function visit(dir) {
    for (const entry of await readdir(join('apps', dir), { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      if (!dir && only.length && !only.includes(entry.name)) continue
      const path = join(dir, entry.name)
      if (entry.isDirectory()) await visit(path)
      else if (entry.name.endsWith('.test.ts')) listing.push(path)
    }
  }
  await visit('')
} catch {
  listing = []
}
const files = listing
  .map((entry) => `apps/${entry.split(sep).join('/')}`)
  .filter((file) => regexes.some((re) => re.test(file)))

const selected = files
  .filter((f) => only.length === 0 || only.some((app) => f.includes(`apps/${app}/`)))
  .sort()

if (selected.length === 0) {
  console.error(only.length ? `No test files for: ${only.join(', ')}` : 'No test files found')
  process.exit(1)
}

/**
 * What to hand node:test. Normally the bundled files, one path each — the set is
 * explicit and every supported Node reads it the same way.
 *
 * An app with a few hundred test files overflows the Windows command line
 * (spawn ENAMETOOLONG, ~32k), which made the largest apps unrunnable locally.
 * Past that point, name the whole output directory instead: only the selected
 * files were built into it, so the set is identical either way. Node 22 turned
 * positional arguments into glob patterns, where a bare directory matches the
 * directory itself and nothing in it — so which spelling means "this tree"
 * depends on the runtime.
 */
function testArgs(dir, files) {
  const budget = 30000
  if (files.reduce((n, f) => n + f.length + 3, 0) < budget) return files
  return Number(process.versions.node.split('.')[0]) >= 22 ? [join(dir, '**', '*.test.mjs')] : [dir]
}

const outDir = await mkdtemp(join(tmpdir(), 'veltrix-app-tests-'))

const built = []

try {
  for (const file of selected) {
    // Mirror the source layout in the temp dir so a failure reports a path the
    // reader can map straight back to the repo.
    const outfile = join(outDir, relative('.', file).replace(/\.ts$/, '.mjs'))
    built.push(outfile)
    await mkdir(join(outfile, '..'), { recursive: true })
    await build({
      entryPoints: [file],
      outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      logLevel: 'error',
      // Node's own modules stay external; everything else (handlers, libs, the
      // SDK) is bundled exactly as the platform bundles a handler.
      external: ['node:*'],
      // The tests are Jest-shaped but no Jest is installed; supply the globals.
      inject: ['scripts/test-globals.mjs'],
      // A vendored CJS dependency (e.g. `yaml`) may itself call require() on a
      // bare Node builtin (e.g. `require('process')`) — valid CJS, but esbuild
      // cannot statically rewrite that into an ESM import once it's wrapped by
      // its own CJS-interop shim, and throws "Dynamic require of X is not
      // supported" at runtime instead. A real `require` in module scope (via
      // createRequire) is what esbuild's shim falls back to when present.
      banner: {
        js: "import { createRequire as __veltrixCreateRequire } from 'node:module';\nconst require = __veltrixCreateRequire(import.meta.url);",
      },
    })
  }

  console.log(`Running ${selected.length} app test file(s)\n`)
  const child = spawn(process.execPath, ['--test', ...testArgs(outDir, built)], { stdio: 'inherit' })
  const code = await new Promise((resolve) => child.on('exit', resolve))
  process.exitCode = code ?? 1
} finally {
  await rm(outDir, { recursive: true, force: true })
}
