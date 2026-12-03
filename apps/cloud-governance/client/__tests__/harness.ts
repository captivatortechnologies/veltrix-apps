import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import type { ConfirmationOptions } from '@veltrixsecops/app-sdk/ui'

// Renders the real pages in jsdom outside the platform, so every SDK component
// is its plain fallback. The bundler and the browser libraries are the repo's
// own (esbuild at the root, jsdom and React beside the SDK), resolved from the
// repository root the test runner starts in.
const REPO = process.cwd()
const APP = join(REPO, 'apps', 'cloud-governance')
const SDK = join(REPO, 'sdk')

type Build = (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>
type Dom = { window: Window & { eval(code: string): void; close(): void } & Record<string, any> }
type JsdomConstructor = new (html: string, options: Record<string, unknown>) => Dom

const fromRoot = createRequire(join(REPO, 'package.json'))
const fromSdk = createRequire(join(SDK, 'package.json'))

export type PageName = 'OverviewPage' | 'RunsPage'

export interface ApiCall {
  method: string
  path: string
}

export interface HarnessOptions {
  /** Answers a request to the app's API by method and path (query string included). */
  respond: (call: ApiCall) => unknown
  inventory?: Array<{ id: string; hostname: string; type: string[] }>
  /** Decides each confirmation the page asks for. Defaults to declining. */
  onConfirm?: (options: ConfirmationOptions) => boolean
}

export interface Harness {
  document: Document
  calls: ApiCall[]
  confirmations: ConfirmationOptions[]
  show(page: PageName): Promise<void>
  /** Waits until `ready` holds, failing with `what` if it never does. */
  until(ready: () => boolean, what: string): Promise<void>
  button(label: string): HTMLButtonElement | undefined
  stat(label: string): string | undefined
  close(): void
}

let bundle: Promise<string> | null = null

function pagesBundle(): Promise<string> {
  bundle ??= (fromRoot('esbuild').build as Build)({
    stdin: {
      contents: `import React from 'react'; import { createRoot } from 'react-dom/client'
        import OverviewPage from './client/pages/OverviewPage'; import RunsPage from './client/pages/RunsPage'
        const pages = { OverviewPage, RunsPage }
        const root = createRoot(document.getElementById('root'))
        window.showPage = (name) => root.render(React.createElement(pages[name]))`,
      resolveDir: APP,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    logLevel: 'silent',
    alias: {
      react: dirname(fromSdk.resolve('react/package.json')),
      'react-dom': dirname(fromSdk.resolve('react-dom/package.json')),
      '@veltrixsecops/app-sdk/client': resolve(SDK, 'src/client/index.ts'),
      '@veltrixsecops/app-sdk/ui': resolve(SDK, 'src/ui/index.tsx'),
    },
  }).then((result) => result.outputFiles[0].text)
  return bundle
}

const API = '/api/apps/cloud-governance'

export async function mountPages(options: HarnessOptions): Promise<Harness> {
  const { JSDOM } = fromSdk('jsdom') as { JSDOM: JsdomConstructor }
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { runScripts: 'outside-only', url: 'https://veltrix.example' })
  const { window } = dom
  const calls: ApiCall[] = []
  const confirmations: ConfirmationOptions[] = []

  window.__VELTRIX_APP_RUNTIME__ = {
    sdk: { listInventory: async () => options.inventory ?? [] },
    ui: {
      useConfirmDialog: () => ({
        confirm: async (asked: ConfirmationOptions) => {
          confirmations.push(asked)
          return options.onConfirm?.(asked) ?? false
        },
      }),
    },
    authFetch: async (url: string, init?: { method?: string }) => {
      const call = { method: init?.method ?? 'GET', path: url.replace(API, '') }
      calls.push(call)
      const body = options.respond(call)
      return { ok: true, status: 200, json: async () => body }
    },
  }
  window.eval(await pagesBundle())

  const tick = () => new Promise<void>((done) => setTimeout(done, 10))
  const until = async (ready: () => boolean, what: string) => {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (ready()) return
      await tick()
    }
    throw new Error(`Timed out waiting for ${what}. Page text: ${window.document.body.textContent?.slice(0, 400)}`)
  }

  return {
    document: window.document,
    calls,
    confirmations,
    until,
    show: async (page) => {
      window.showPage(page)
      await tick()
    },
    button: (label) => [...window.document.querySelectorAll('button')].find((button) => button.textContent?.trim() === label),
    stat: (label) => [...window.document.querySelectorAll('p')].find((p) => p.textContent === label)?.nextElementSibling?.textContent ?? undefined,
    close: () => window.close(),
  }
}
