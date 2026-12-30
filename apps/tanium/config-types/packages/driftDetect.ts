import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildTaniumBaseUrl, resolveTaniumSession } from '../../lib/taniumApi'
import { getEntityByName } from '../../lib/taniumRestEntity'
import { PACKAGES_RESOURCE, packageTimeout, type TaniumPackage } from './_shared'

/** Missing deployed objects are drift. Unreadable objects are unchecked. */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const canvas = ctx.deployedConfig ?? ctx.canvas
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let incomplete = false

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const base = buildTaniumBaseUrl(component, connectivity, connectivityProvider)

  let session: string
  try {
    session = await resolveTaniumSession(base, credential)
  } catch {
    return { hasDrift: false, diffs, checked: false }
  }

  for (const item of items) {
    const name = String(item.fields.name ?? '').trim()
    if (!name) continue

    let match: TaniumPackage | null
    try {
      match = await getEntityByName<TaniumPackage>(base, session, PACKAGES_RESOURCE, name)
    } catch {
      incomplete = true
      continue
    }
    if (!match) {
      diffs.push({ field: name, expected: 'present', actual: 'missing', severity: 'critical' })
      continue
    }

    const expectedCommand = String(item.fields.command ?? '').trim()
    const actualCommand = String(match.command ?? '').trim()
    if (expectedCommand && actualCommand !== expectedCommand) {
      diffs.push({
        field: `${name}.command`,
        expected: expectedCommand,
        actual: actualCommand,
        severity: 'warning',
      })
    }

    const expectedTimeout = String(item.fields.commandTimeout ?? '').trim()
    if (expectedTimeout && /^\d+$/.test(expectedTimeout)) {
      const actualTimeout = packageTimeout(match)
      if (actualTimeout !== undefined && String(actualTimeout) !== expectedTimeout) {
        diffs.push({
          field: `${name}.commandTimeout`,
          expected: expectedTimeout,
          actual: String(actualTimeout),
          severity: 'info',
        })
      }
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(incomplete ? { checked: false } : {}) }
}
