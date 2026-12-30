import { build } from 'esbuild'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

// Optional server check. Use VELTRIX_MAIN_DIR and VELTRIX_COMMUNITY_DIR to
// exercise the actual sandbox process runners. Only invoke their read paths.
export async function prepareRunners(appId, cases, dir, temp) {
  const runners = []

  const cjs = { bundle: true, platform: 'node', format: 'cjs' }
  for (const [edition, root] of [
    ['Main', process.env.VELTRIX_MAIN_DIR],
    ['Community', process.env.VELTRIX_COMMUNITY_DIR],
  ]) {
    if (!root) continue
    const src = join(root, 'server/src/module/sandbox/runner')
    const out = join(temp, edition)
    await build({
      ...cjs,
      entryPoints: [join(src, 'runner-invoker.ts'), join(src, 'sandbox-runner-entry.ts')],
      external: ['esbuild'],
      outdir: out,
      plugins: [
        {
          name: 'resolve-build-tool',
          setup(b) {
            b.onResolve({ filter: /^esbuild$/ }, () => ({
              path: createRequire(import.meta.url).resolve('esbuild'),
              external: true,
            }))
          },
        },
      ],
    })
    const { invokeSandboxHandler } = createRequire(import.meta.url)(join(out, 'runner-invoker.js'))
    runners.push({ edition, invoke: invokeSandboxHandler })
  }
  if (runners.length)
    await build({
      ...cjs,
      entryPoints: Object.keys(cases).flatMap((id) =>
        ['validate', 'healthCheck', 'driftDetect', 'getStatus'].map((h) =>
          join(dir, 'config-types', id, h + '.ts'),
        ),
      ),
      outbase: join(dir, 'config-types'),
      outdir: join(temp, 'app'),
    })

  return async function checkRunners(id, ctx, changed = false) {
    const evidence = {}
    for (const { edition, invoke } of runners) {
      evidence[edition] = {}
      for (const handler of changed
        ? ['driftDetect']
        : ['validate', 'getStatus', 'healthCheck', 'driftDetect']) {
        const needsTarget = handler === 'healthCheck' || handler === 'driftDetect'
        const sandbox = { sandbox: true, appId, configTypeId: id, canvas: ctx.canvas, settings: ctx.settings }
        if (needsTarget)
          Object.assign(sandbox, {
            component: ctx.component,
            credential: ctx.credential,
            connectivity: ctx.connectivity,
          })
        if (handler === 'driftDetect') sandbox.deployedConfig = ctx.canvas
        const run = await invoke({
          handlerPath: join(temp, 'app', id, handler + '.js'),
          handlerName: handler,
          ctx: sandbox,
          platformData: { components: [ctx.component], latestDeployment: null },
          cwd: join(temp, 'app'),
        })
        assert.ok(run.ok, edition + ' ' + handler + ' failed ' + run.error)
        const data = run.result
        const ok =
          handler === 'validate'
            ? data.valid
            : handler === 'getStatus'
              ? data.deployed === false
              : handler === 'healthCheck'
                ? data.healthy && data.score === 100
                : data.checked !== false && data.hasDrift === changed && !!data.diffs.length === changed
        assert.ok(ok, edition + ' ' + handler + ' unexpected result')
        evidence[edition][handler] = { durationMs: run.durationMs, ok: true }
      }
    }
    return evidence
  }
}
