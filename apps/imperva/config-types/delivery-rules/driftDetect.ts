import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import {
  buildImpervaClient,
  ruleFamily,
  INCAP_RULES_LIST_PATH,
  isApiSuccess,
  parseJson,
  type ImpervaEnvelope,
} from '../../lib/impervaApi'
import {
  classifyDelivery,
  declaredDeliveryValues,
  findRule,
  liveDeliveryValues,
  normalizeEnabled,
  readDeliveryFields,
  rulesFromResponse,
  type IncapRule,
} from './_shared'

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
      return null
    }
  }

  for (const item of items) {
    const fields = readDeliveryFields(item.fields)
    const kind = classifyDelivery(fields.action)
    if (!fields.siteId || !fields.name || !kind) continue

    const rules = await loadRules(fields.siteId, ruleFamily(fields.action))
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

    if (match.action && match.action !== fields.action)
      diffs.push({
        field: label + '.action',
        expected: fields.action,
        actual: String(match.action),
        severity: 'warning',
      })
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
        expected: String(fields.enabled),
        actual: String(liveEnabled),
        severity: 'warning',
      })
    }

    const declared = declaredDeliveryValues(fields)
    const live = liveDeliveryValues(match, kind)
    for (const key of Object.keys({ ...declared, ...live })) {
      if (key === 'name' || key === 'action' || key === 'enabled' || key === 'filter') continue
      const expected = declared[key] ?? ''
      const actual = live[key] ?? ''
      if (expected !== actual) diffs.push({ field: `${label}.${key}`, expected, actual, severity: 'warning' })
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(checkedAll ? {} : { checked: false }) }
}
