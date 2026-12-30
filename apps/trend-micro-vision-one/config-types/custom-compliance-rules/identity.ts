import type { PipelineContext } from '@veltrixsecops/app-sdk'
import type { VisionOneClient, VisionOneResponse } from '../../lib/visionOneApi'
import type { CustomRuleRollbackEntry } from './deploy'
import {
  customRuleItemPath,
  normalizeName,
  ruleIdFromResponse,
  validRuleId,
  type CustomRule,
} from './_shared'

export async function targets(ctx: PipelineContext) {
  const items = ctx.canvas.items ?? ctx.canvas.sections ?? []
  if (!items.length) throw Error('No rules supplied.')
  const current = (ctx as { currentRollbackData?: unknown }).currentRollbackData
  const last = current !== undefined ? { rollbackData: current }
    : await ctx.platform.getLatestDeployment(ctx.canvas.canvasId, { status: 'SUCCEEDED' })
  const saved = (last?.rollbackData as { previous?: CustomRuleRollbackEntry[] } | undefined)?.previous
  if (last && !Array.isArray(saved)) throw Error('Missing custom rule deployment history.')
  const names = new Set<string>()
  const ids = new Set<string>()
  return items.map((item) => {
    const name = normalizeName(item.fields.name)
    if (!name || names.has(name)) throw Error('Each rule needs a unique name.')
    names.add(name)
    const matches = (saved ?? []).filter(
      (row) => (row.itemId && row.itemId === item.id) || normalizeName(row.name) === name,
    )
    const previous = matches[0]?.prior?.id ?? matches[0]?.createdId
    const explicit = item.fields.ruleId
    if (explicit != null && explicit !== '' && !validRuleId(explicit)) throw Error('Invalid custom rule ID.')
    if (matches.length > 1 || (previous && explicit && previous !== explicit))
      throw Error('Conflicting custom rule IDs. Check the last deployment.')
    const id = explicit || previous
    if (!id) {
      if (matches.length || (item.fields.createNew !== true && item.fields.createNew !== 'true'))
        throw Error('Enter the existing rule ID or explicitly select Create new rule for a new item.')
      return { item, id: null }
    }
    if (!validRuleId(id) || ids.has(id)) throw Error('Invalid or duplicate custom rule ID.')
    ids.add(id)
    return { item, id }
  })
}

export async function readRule(client: VisionOneClient, id: string | null): Promise<CustomRule> {
  if (!id) throw Error('No saved custom rule ID.')
  const res = await client.getBeta(customRuleItemPath(id))
  if (res.status !== 200) throw Error('Custom rule read failed (HTTP ' + res.status + ').')
  const rule = res.json as CustomRule
  if (
    !rule ||
    rule.id !== id ||
    typeof rule.enabled !== 'boolean' ||
    !['name', 'description', 'provider', 'service', 'resourceType', 'riskLevel'].every(
      (k) => typeof rule[k] === 'string' && rule[k].trim(),
    ) ||
    ![rule.attributes, rule.eventRules, rule.categories].every((v) => Array.isArray(v) && v.length)
  )
    throw Error('Incomplete or mismatched custom rule response.')
  return rule
}

export function createdRuleId(res: VisionOneResponse, baseUrl: string): string | null {
  const body = ruleIdFromResponse(res.json)
  const location = res.headers.location
  if (!location) return validRuleId(body) ? body : null
  try {
    const url = new URL(location, baseUrl)
    const match = /^\/beta\/cloudPosture\/customRules\/([^/]+)\/?$/.exec(url.pathname)
    const id = match?.[1]
    if (
      url.origin !== new URL(baseUrl).origin ||
      url.username ||
      url.password ||
      !validRuleId(id) ||
      (body && id !== body)
    )
      return null
    return id
  } catch {
    return null
  }
}
