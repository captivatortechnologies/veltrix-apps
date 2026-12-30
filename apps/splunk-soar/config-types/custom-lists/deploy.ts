import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildSoarUrl, buildAuthHeader, sendJson } from '../../lib/soarApi'
import { readList, usableListId } from './readList'
import { buildListSpec } from './_shared'

/** Read identity and rollback rows together before replacing a custom list. */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, canvas } = ctx
  const items = canvas.items ?? canvas.sections ?? []

  if (!credential) return { success: false, message: 'Missing credential for custom list deployment' }

  const base = buildSoarUrl(component, connectivity)
  const headers = buildAuthHeader(credential)

  const previous: Array<{
    name: string
    listId: number | string | null
    existedBefore: boolean
    content: string[][] | null
  }> = []
  const applied: string[] = []

  try {
    const seen = new Set<string>()

    for (const item of items) {
      const spec = buildListSpec(item.fields)
      if (!spec.id) continue
      if (spec.error || !spec.content) {
        return {
          success: false,
          message: `Custom list ${spec.id}: ${spec.error ?? 'invalid configuration'}`,
          artifacts: { applied },
          rollbackData: { previous },
        }
      }

      if (seen.has(spec.id.toLowerCase())) throw Error('Duplicate custom list')
      seen.add(spec.id.toLowerCase())
      const existing = await readList(base, headers, spec.id)
      if (existing) {
        const priorContent = existing.content
        await sendJson(
          'POST',
          `${base}/rest/decided_list/${encodeURIComponent(String(existing.id))}`,
          headers,
          { content: spec.content },
        )
        previous.push({ name: spec.id, listId: existing.id, existedBefore: true, content: priorContent })
      } else {
        const created = await sendJson<{ id?: number | string }>(
          'POST',
          `${base}/rest/decided_list`,
          headers,
          {
            name: spec.id,
            content: spec.content,
          },
        )
        previous.push({
          name: spec.id,
          listId: usableListId(created?.id) ? created.id : null,
          existedBefore: false,
          content: null,
        })
        if (!usableListId(created?.id))
          throw Error('List created without a confirmed ID. Review before retrying.')
      }
      applied.push(spec.id)
    }

    return {
      success: true,
      message: `Applied ${applied.length} custom list(s): ${applied.join(', ') || '(none)'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Custom list deploy failed after ${applied.length} list(s): ${error instanceof Error ? error.message : 'Unknown error'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  }
}
