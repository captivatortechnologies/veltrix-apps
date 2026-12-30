import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import {
  buildImpervaClient,
  INCAP_RULES_LIST_PATH,
  isApiSuccess,
  parseJson,
  type ImpervaEnvelope,
} from '../../lib/impervaApi'
import { findRule, normalizeEnabled, readRuleFields, rulesFromResponse, type IncapRule } from './_shared'

/** Only report absence after a complete inventory read. */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const canvas = ctx.deployedConfig ?? ctx.canvas
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let checkedAll = true

  const built = buildImpervaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) return { hasDrift: false, diffs, checked: false }
  const { client } = built

  const rulesBySite = new Map<string, IncapRule[]>()
  const loadRules = async (siteId: string, family: string): Promise<IncapRule[] | null> => {
    const key = siteId + '/' + family
    if (rulesBySite.has(key)) return rulesBySite.get(key) ?? null
    try {
      const res = await client.post(INCAP_RULES_LIST_PATH, { site_id: siteId })
      const json = parseJson<ImpervaEnvelope>(res.body)
      if (!res.ok || !isApiSuccess(json)) return null
      const rules = rulesFromResponse(json, family)
      rulesBySite.set(key, rules)
      return rules
    } catch {
      return null // best-effort: can't read this site's rules, no drift asserted
    }
  }

  for (const item of items) {
    const fields = readRuleFields(item.fields)
    if (!fields.siteId || !fields.name) continue

    const rules = await loadRules(fields.siteId, 'incap_rules')
    if (!rules) {
      checkedAll = false
      continue
    }
    const match = findRule(rules, fields.name)
    const label = `${fields.name} (site ${fields.siteId})`
    if (!match) {
      diffs.push({ field: label, expected: 'present', actual: 'missing', severity: 'warning' })
      continue
    }

    const liveAction = String(match.action ?? '').trim()
    if (liveAction && liveAction !== fields.action) {
      diffs.push({
        field: `${label}.action`,
        expected: fields.action,
        actual: liveAction,
        severity: 'warning',
      })
    }

    const liveFilter = String(match.filter ?? '').trim()
    if (liveFilter !== fields.filter) {
      diffs.push({
        field: `${label}.filter`,
        expected: fields.filter,
        actual: liveFilter,
        severity: 'warning',
      })
    }

    const liveEnabled = normalizeEnabled(match.enabled)
    if (liveEnabled !== fields.enabled) {
      diffs.push({
        field: `${label}.enabled`,
        expected: fields.enabled,
        actual: liveEnabled,
        severity: 'warning',
      })
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(checkedAll ? {} : { checked: false }) }
}
