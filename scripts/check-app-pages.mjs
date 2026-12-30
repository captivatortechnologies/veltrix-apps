// Renders every app's Setup Guide and Overview outside the platform (the SDK's
// plain fallbacks) and fails on a build error, a render error, an empty page or
// a guide with fewer than four steps. cloud-governance keeps its own pages.
// Then mounts every other page an app ships (inside a stub app context, with
// the network stubbed to return nothing) and fails on a build or render error.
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
const checkedApps = new Set()
const alias = {
  react: reactDir,
  'react-dom': reactDomDir,
  '@veltrixsecops/app-sdk/connections': join(root, 'sdk/src/connections/index.tsx'),
  '@veltrixsecops/app-sdk/client': join(root, 'sdk/src/client/index.ts'),
  '@veltrixsecops/app-sdk/hooks': join(root, 'sdk/src/hooks/index.ts'),
  '@veltrixsecops/app-sdk/ui': join(root, 'sdk/src/ui/index.tsx'),
  ...Object.fromEntries(
    ['byol', 'access-servers']
      .map((name) => [name, join(root, 'sdk/src', name, 'index.tsx')])
      .filter(([, file]) => existsSync(file))
      .map(([name, file]) => [`@veltrixsecops/app-sdk/${name}`, file]),
  ),
}
let failures = 0
let rendered = 0
let smoked = 0

async function smokeOtherPages(app, dir) {
  const pagesDir = join(dir, 'client/pages')
  if (!existsSync(pagesDir)) return
  const pages = readdirSync(pagesDir).filter(
    (file) => /Page\.tsx$/.test(file) && (!checkedApps.has(app) || !['SetupGuidePage.tsx', 'OverviewPage.tsx'].includes(file)),
  )
  if (pages.length === 0) return
  const imports = pages.map((file, i) => `import P${i} from './client/pages/${file.replace(/\.tsx$/, '')}';`).join('')
  const list = pages.map((file, i) => `[${JSON.stringify(file)}, P${i}]`).join(',')
  const result = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
        import {AppContext} from '@veltrixsecops/app-sdk/hooks'; ${imports}
        const context={appId:${JSON.stringify(app)},customerId:'c1',user:null,customer:null,settings:{},branding:null,
          getComponents:async()=>[],getCredentials:async()=>[],getTags:async()=>[],permissions:{has:()=>true,list:()=>[]}};
        class Boundary extends React.Component{constructor(p){super(p);this.state={error:null}}
          static getDerivedStateFromError(error){return {error}}
          render(){return this.state.error?React.createElement('p',{'data-crash':String(this.state.error.message)}):this.props.children}}
        window.pages=[${list}].map(([name,Page])=>{const el=document.createElement('div');document.body.appendChild(el);
          flushSync(()=>createRoot(el).render(React.createElement(AppContext.Provider,{value:context},
            React.createElement(Boundary,null,React.createElement(React.Suspense,{fallback:null},React.createElement(Page))))));
          return {name,el}});`,
      resolveDir: dir, loader: 'tsx',
    },
    bundle: true, write: false, platform: 'browser', format: 'iife', logLevel: 'silent', alias,
  })
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://veltrix.example' })
  dom.window.console.error = () => {}
  dom.window.fetch = async url => {
    const body = String(url).includes('/cloud-governance/runs/summary')
      ? { since: '', recentRuns: 0, matchedInLatestPreviews: 0, latestByPolicy: [] }
      : []
    return Response.json(body)
  }
  dom.window.eval(result.outputFiles[0].text)
  await new Promise((resolve) => setTimeout(resolve, 50))
  const crashed = dom.window.pages
    .map(({ name, el }) => [name, el.querySelector('[data-crash]')?.getAttribute('data-crash')])
    .filter(([, crash]) => crash)
  const empty = dom.window.pages.filter(({ el }) => el.textContent.trim() === '').map(({ name }) => name)
  smoked += pages.length
  dom.window.close()
  const problems = [...crashed.map(([name, crash]) => `${name} crashed: ${crash.slice(0, 160)}`), ...empty.map((name) => `${name} rendered nothing`)]
  if (problems.length) throw new Error(problems.join(' | '))
  checkedApps.add(app)
}

for (const app of readdirSync(join(root, 'apps')).sort()) {
  const dir = join(root, 'apps', app)
  if (!existsSync(join(dir, 'client/pages/SetupGuidePage.tsx'))) continue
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
      alias,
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
    checkedApps.add(app)
    rendered++
    dom.window.close()
  } catch (error) {
    failures++
    console.log(`FAIL ${app}: ${String(error.message).slice(0, 300)}`)
  }
}
for (const app of readdirSync(join(root, 'apps')).sort()) {
  try {
    await smokeOtherPages(app, join(root, 'apps', app))
  } catch (error) {
    failures++
    console.log(`FAIL ${app}: ${String(error.message).slice(0, 400)}`)
  }
}
console.log(`rendered ${checkedApps.size} apps (${rendered} overview and setup guide pairs, ${smoked} additional pages), ${failures} failing`)
if (failures) process.exit(1)
