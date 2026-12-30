import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildTaniumBaseUrl, resolveTaniumSession } from '../../lib/taniumApi'
import { getEntityByName } from '../../lib/taniumRestEntity'
import { SAVED_QUESTIONS_RESOURCE, savedQuestionText, type TaniumSavedQuestion } from './_shared'

/** Missing deployed objects are drift. Unreadable objects are unchecked. */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const canvas = ctx.deployedConfig ?? ctx.canvas
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let checkedAll = true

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
    const expected = String(item.fields.questionText ?? '').trim()
    const questionId = String(item.fields.questionId ?? '').trim()
    if (!name || !expected || questionId) continue

    let match: TaniumSavedQuestion | null
    try {
      match = await getEntityByName<TaniumSavedQuestion>(base, session, SAVED_QUESTIONS_RESOURCE, name)
    } catch {
      checkedAll = false
      continue
    }
    if (!match) {
      diffs.push({ field: name, expected: 'present', actual: 'missing', severity: 'critical' })
      continue
    }

    const actual = savedQuestionText(match)
    if (actual && actual !== expected) {
      diffs.push({ field: `${name}.questionText`, expected, actual, severity: 'warning' })
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(checkedAll ? {} : { checked: false }) }
}
