// Renders every app's Setup Guide and Overview outside the platform (the SDK's
// plain fallbacks) and fails on a build error, a render error, an empty page or
// a guide with fewer than four steps. cloud-governance keeps its own pages.
//
// Usage: node scripts/check-app-pages.mjs
import { build } from 'esbuild'
import { readdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const sdk = createRequire(new URL('../sdk/package.json', import.meta.url))
const { JSDOM } = sdk('jsdom')
const reactDir = dirname(sdk.resolve('react/package.json'))
const reactDomDir = dirname(sdk.resolve('react-dom/package.json'))
const skip = new Set(['cloud-governance'])
let failures = 0
let rendered = 0

for (const app of readdirSync(join(root, 'apps')).sort()) {
  const dir = join(root, 'apps', app)
  if (skip.has(app) || !existsSync(join(dir, 'client/pages/SetupGuidePage.tsx'))) continue
  try {
    const result = await build({
      stdin: {
        contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
          import Setup from './client/pages/SetupGuidePage'; import Overview from './client/pages/OverviewPage';
          const mount=(C)=>{const el=document.createElement('div');document.body.appendChild(el);flushSync(()=>createRoot(el).render(React.createElement(C)));return el}
          window.setup=mount(Setup); window.overview=mount(Overview);`,
        resolveDir: dir, loader: 'tsx',
      },
      bundle: true, write: false, platform: 'browser', format: 'iife', logLevel: 'silent',
      alias: {
        react: reactDir, 'react-dom': reactDomDir,
        '@veltrixsecops/app-sdk/connections': join(root, 'sdk/src/connections/index.tsx'),
        '@veltrixsecops/app-sdk/client': join(root, 'sdk/src/client/index.ts'),
        '@veltrixsecops/app-sdk/ui': join(root, 'sdk/src/ui/index.tsx'),
      },
    })
    const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://veltrix.example' })
    const errors = []
    dom.window.console.error = (...args) => errors.push(args.map(String).join(' ').slice(0, 200))
    dom.window.eval(result.outputFiles[0].text)
    const steps = [...dom.window.setup.querySelectorAll('ol > li')].filter((li) => li.querySelector(':scope > h3'))
    const overview = dom.window.overview.textContent.trim()
    const problems = [...errors]
    if (steps.length < 4) problems.push(`only ${steps.length} steps`)
    if (steps.some((li) => li.textContent.trim().length < 40)) problems.push('empty step')
    if (overview.length < 60) problems.push('empty overview')
    if (/undefined|\[object Object\]/.test(dom.window.setup.textContent + overview)) problems.push('undefined in text')
    if (problems.length) { failures++; console.log(`FAIL ${app}: ${problems.join(' | ')}`) }
    rendered++
    dom.window.close()
  } catch (error) {
    failures++
    console.log(`FAIL ${app}: ${String(error.message).slice(0, 300)}`)
  }
}
console.log(`rendered ${rendered} apps, ${failures} failing`)
if (failures) process.exit(1)
