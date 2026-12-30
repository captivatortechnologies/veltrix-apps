import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildTenableClient, parseJson, tenableErrorMessage, type TenableClient } from '../../lib/tenable'
import { extractAgentExclusionSpecs, type AgentExclusionSpec, type LiveAgentExclusion } from './validate'

export interface AgentExclusionRollbackEntry {
  name: string
  /** Cloud scanner id the exclusion lives under — needed to build the path. */
  scannerId: string
  existed: boolean
  /** Numeric id (or uuid) returned by the API — the rollback key. */
  id?: number | string
  /** Prior state captured before an update, replayed on rollback. */
  prior?: Pick<LiveAgentExclusion, 'name' | 'members' | 'description' | 'schedule'>
}

/** Path base for a cloud scanner's agent exclusions collection. */
export function agentExclusionsPath(scannerId: string): string {
  if (!/^[1-9][0-9]*$/.test(scannerId)) throw Error('Invalid scanner ID')
  return `/scanners/${scannerId}/agents/exclusions`
}

/**
 * Deploy agent scan exclusions to a Tenable VM tenant via the Agent Exclusions
 * API. Agent exclusions live under a cloud scanner, so every call is scoped to
 * the item's scannerId: /scanners/{scannerId}/agents/exclusions.
 *
 * For each declared agent exclusion:
 *   - GET  /scanners/{scannerId}/agents/exclusions        — list + find by name
 *   - PUT  /scanners/{scannerId}/agents/exclusions/{id}   — update (keyed on id)
 *   - POST /scanners/{scannerId}/agents/exclusions        — create (capture id)
 *
 * Names are not guaranteed unique by the API, so create-vs-update is decided by
 * the first name match in the live list and rollback is keyed on the id the API
 * returns — never on the name.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const built = buildTenableClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client, baseUrl } = built

  const specs = extractAgentExclusionSpecs(ctx.canvas).filter((s) => s.name)
  const rollbackState: AgentExclusionRollbackEntry[] = []
  const deployed: string[] = []

  try {
    for (const spec of specs) {
      if (spec.members) throw Error('Cannot apply a member-scoped exclusion to an entire scanner')
      const existing = await findAgentExclusion(client, spec.scannerId, spec.name)

      if (existing && existing.id !== undefined) {
        rollbackState.push({
          name: spec.name,
          scannerId: spec.scannerId,
          existed: true,
          id: existing.id,
          prior: {
            name: existing.name,
            // Capture an explicit empty so rollback can clear a value the
            // deployment set on an exclusion that previously had none.
            description: existing.description ?? '',
            schedule: existing.schedule ?? null,
          },
        })

        const res = await client.request('PUT', `${agentExclusionsPath(spec.scannerId)}/${existing.id}`, {
          body: buildAgentExclusionBody(spec),
        })
        if (!res.ok) {
          throw new Error(`Failed to update agent exclusion "${spec.name}": ${tenableErrorMessage(res)}`)
        }
      } else {
        const res = await client.request('POST', agentExclusionsPath(spec.scannerId), {
          body: buildAgentExclusionBody(spec),
        })
        if (!res.ok) {
          throw new Error(`Failed to create agent exclusion "${spec.name}": ${tenableErrorMessage(res)}`)
        }
        const created = parseJson<LiveAgentExclusion>(res.body)
        const createdId = created?.id
        rollbackState.push({ name: spec.name, scannerId: spec.scannerId, existed: false, id: createdId })
        if (createdId === undefined) {
          throw new Error(`Agent exclusion "${spec.name}" was created but the API returned no id`)
        }
      }

      deployed.push(spec.name)
    }

    return {
      success: true,
      message: `Deployed ${deployed.length} agent exclusion(s) to Tenable tenant at ${baseUrl}: ${deployed.join(', ')}`,
      artifacts: { baseUrl, deployedAgentExclusions: deployed },
      rollbackData: {
        previousState: rollbackState,
        createdIds: rollbackState.filter((e) => !e.existed && e.id !== undefined).map((e) => e.id),
      },
    }
  } catch (error) {
    return {
      success: false,
      message: `Agent exclusion deployment failed after ${deployed.length} of ${specs.length} exclusion(s): ${
        error instanceof Error ? error.message : 'Unknown error'
      }`,
      artifacts: { baseUrl, deployedAgentExclusions: deployed },
      // Partial rollback data lets the platform revert what was already applied.
      rollbackData: {
        previousState: rollbackState,
        createdIds: rollbackState.filter((e) => !e.existed && e.id !== undefined).map((e) => e.id),
      },
    }
  }
}

// --- Helpers ---

/**
 * Look up an agent exclusion by exact name in the scanner's list; null when
 * absent. Scoped to the cloud scanner the exclusion lives under.
 */
export async function findAgentExclusion(
  client: TenableClient,
  scannerId: string,
  name: string,
): Promise<LiveAgentExclusion | null> {
  const res = await client.request('GET', agentExclusionsPath(scannerId))
  if (!res.ok) {
    throw new Error(`Failed to list agent exclusions while resolving "${name}": ${tenableErrorMessage(res)}`)
  }
  const exclusions = parseJson<{ exclusions?: LiveAgentExclusion[] }>(res.body)?.exclusions
  if (!Array.isArray(exclusions) || exclusions.some((e) => !e?.name || e.id == null))
    throw Error('Invalid Tenable exclusion list')
  const matches = exclusions.filter((e) => e.name === name)
  if (matches.length > 1) throw Error('Ambiguous Tenable exclusion name')
  return matches[0] ?? null
}

/**
 * Assemble the schedule object per the Agent Exclusions API rules:
 * Every schedule sends the window + an rrules OBJECT, attaching byweekday only for
 *     WEEKLY and bymonthday only for MONTHLY (where each is meaningful)
 */
export function buildSchedule(spec: AgentExclusionSpec): Record<string, unknown> {
  if (!spec.starttime || !spec.endtime) throw Error('A complete schedule is required')

  const freq = spec.freq ?? 'ONETIME'
  const rrules: Record<string, unknown> = { freq, interval: spec.interval ?? 1 }
  if (freq === 'WEEKLY' && spec.byweekday) {
    rrules.byweekday = spec.byweekday
  }
  if (freq === 'MONTHLY' && spec.bymonthday !== undefined) {
    rrules.bymonthday = spec.bymonthday
  }

  return {
    enabled: spec.enabled,
    starttime: spec.starttime,
    endtime: spec.endtime,
    timezone: spec.timezone ?? 'Etc/UTC',
    rrules,
  }
}

/** Build the create/update request body for an agent exclusion. */
export function buildAgentExclusionBody(spec: AgentExclusionSpec): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: spec.name,
    schedule: buildSchedule(spec),
  }
  if (spec.members) throw Error('Tenable agent exclusions do not accept members')
  body.description = spec.description ?? ''
  return body
}
