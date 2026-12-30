import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildVisionOneClient, visionOneWriteError } from '../../lib/visionOneApi'
import {
  CUSTOM_RULE_ENDPOINTS,
  buildCustomRuleBody,
  customRuleItemPath,
  extractCustomRuleFields,
  parseJsonArray,
  type CustomRule,
} from './_shared'

import { createdRuleId, readRule, targets } from './identity'
import validate from './validate'

export interface CustomRuleRollbackEntry {
  itemId?: string
  name: string
  /** Prior full rule body when we UPDATED an existing rule (restore target); null when we CREATED it. */
  prior: CustomRule | null
  /** Id assigned when we CREATED a new rule (delete target); null when unresolved or we updated. */
  createdId: string | null
}

export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, settings } = ctx

  if (!credential) {
    return { success: false, message: 'Missing credential for custom-rule deployment' }
  }

  const built = buildVisionOneClient(component?.hostname, credential, settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client } = built

  const previous: CustomRuleRollbackEntry[] = []
  const applied: string[] = []

  try {
    const validation = await validate(ctx)
    if (!validation.valid) throw Error(validation.errors[0]?.message || 'Invalid rule.')
    const planned = []
    for (const { item, id } of await targets(ctx)) {
      planned.push({ item, match: id ? await readRule(client, id) : null })
    }
    for (const { item, match } of planned) {
      const fields = extractCustomRuleFields(item.fields)

      const { value: attributes } = parseJsonArray(fields.attributesRaw, 'Attributes')
      const { value: eventRules } = parseJsonArray(fields.eventRulesRaw, 'Event rules')
      if (!attributes || !eventRules) throw Error('Invalid custom rule JSON.')

      const body = buildCustomRuleBody(fields, attributes, eventRules)

      if (match?.id) {
        const res = await client.patchBeta(customRuleItemPath(match.id), body)
        const error = visionOneWriteError(res)
        if (error) {
          return {
            success: false,
            message: `Custom-rule deploy failed updating "${fields.name}": ${error}`,
            artifacts: { applied },
            rollbackData: { previous },
          }
        }
        previous.push({ itemId: item.id, name: fields.name, prior: match, createdId: null })
      } else {
        const res = await client.postBeta(CUSTOM_RULE_ENDPOINTS.create, body)
        const error = visionOneWriteError(res)
        if (error) {
          return {
            success: false,
            message: `Custom-rule deploy failed creating "${fields.name}": ${error}`,
            artifacts: { applied },
            rollbackData: { previous },
          }
        }
        const createdId = createdRuleId(res, built.baseUrl)
        previous.push({ itemId: item.id, name: fields.name, prior: null, createdId })
        if (!createdId)
          throw Error('Rule created without a reliable ID. Check Vision One before retrying or rolling back.')
      }

      applied.push(fields.name)
    }

    if (applied.length === 0) {
      return {
        success: true,
        message: 'No custom rules to apply.',
        artifacts: { applied: [] },
        rollbackData: { previous: [] },
      }
    }

    return {
      success: true,
      message: `Applied ${applied.length} custom rule(s): ${applied.join(', ')}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Custom-rule deploy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  }
}
