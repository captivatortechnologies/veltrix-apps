import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { cyberArkErrorMessage, parseCollectionArray, parseJson, buildCyberArkClient, type CyberArkClient } from '../../lib/cyberark'
import validate, {
  groupMemberKey,
  vaultGroupKey,
  extractVaultGroupSpecs,
  parseGroupMembers,
  type GroupMemberSpec,
  type LiveGroupMember,
  type LiveVaultGroup,
} from './validate'

/**
 * Rollback state for one group. `priorMembers` is the FULL live membership
 * captured before reconciliation (for both a new and an existing group), so
 * rollback can restore it symmetrically.
 */
export interface VaultGroupRollbackEntry {
  key: string
  label: string
  existed: boolean
  id?: string
  prior?: { groupName: string; description: string; location: string }
  priorMembers: LiveGroupMember[]
}

/**
 * Deploy CyberArk Vault groups via the PVWA Gen2 REST API.
 *
 * Identity is the group name: list /UserGroups, match by groupName, PUT an
 * existing group's fields (when changed) or POST a new one, then reconcile
 * membership (add/remove) against the declared member list. Unlike Account
 * Groups, this DOES support a full delete, so rollback is fully reversible.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const built = buildCyberArkClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client, pvwaUrl } = built

  const validation = await validate(ctx)
  if (!validation.valid) return { success: false, message: validation.errors[0].message }
  const specs = extractVaultGroupSpecs(ctx.canvas).filter((s) => s.groupName)
  const rollbackState: VaultGroupRollbackEntry[] = []
  const createdIds: string[] = []
  const deployed: string[] = []

  try {
    const byKey = await mapGroups(client)

    for (const spec of specs) {
      const label = spec.groupName
      const key = vaultGroupKey(spec)
      const live = byKey.get(key)
      const desired = parseGroupMembers(spec.membersJson).value
      if (!desired) throw Error('Invalid membership. No changes applied to this group.')
      let groupId: string
      let priorMembers: LiveGroupMember[]
      if (live) {
        groupId = String(live.id)
        // Collect rollback state before the first write, including membership changes.
        priorMembers = await listGroupMembers(client, groupId)
        const prior = { groupName: live.groupName ?? label, description: live.description ?? '', location: live.location ?? '\\' }
        rollbackState.push({ key, label, existed: true, id: groupId, prior, priorMembers })
        if (prior.description !== spec.description || prior.location !== spec.location) {
          const res = await client.request('PUT', '/UserGroups/' + encodeURIComponent(groupId), {
            body: { groupName: spec.groupName, description: spec.description, location: spec.location },
          })
          if (!res.ok) throw Error('Failed to update group ' + label + ': ' + cyberArkErrorMessage(res))
        }
      } else {
        const res = await client.request('POST', '/UserGroups', { body: { groupName: spec.groupName, description: spec.description, location: spec.location } })
        if (!res.ok) throw Error('Failed to create group ' + label + ': ' + cyberArkErrorMessage(res))
        const created = parseJson<LiveVaultGroup>(res.body)
        if (!created || !validGroupId(created.id) || (created.groupName !== undefined && vaultGroupKey({groupName: created.groupName}) !== key)) {
          rollbackState.push({key, label, existed:false, priorMembers:[]})
          throw Error('Group created without a reliable ID. Verify it in PVWA before retrying.')
        }
        groupId = String(created.id)
        createdIds.push(groupId)
        rollbackState.push({key, label, existed:false, id: groupId, priorMembers:[]})
        priorMembers = await listGroupMembers(client, groupId)
      }
      await reconcileGroupMembers(client, groupId, desired, priorMembers)
      deployed.push(label)
    }

    await client.logoff()
    return {
      success: true,
      message: `Deployed ${deployed.length} Vault group(s) to ${pvwaUrl}: ${deployed.join(', ')}`,
      artifacts: { pvwaUrl, deployedGroups: deployed },
      rollbackData: { previousState: rollbackState, createdIds },
    }
  } catch (error) {
    await client.logoff()
    return {
      success: false,
      message: `Vault group deployment failed after ${deployed.length} of ${specs.length}: ${
        error instanceof Error ? error.message : 'Unknown error'
      }`,
      artifacts: { pvwaUrl, deployedGroups: deployed },
      rollbackData: { previousState: rollbackState, createdIds },
    }
  }
}

// --- Helpers ---

/** List all Vault groups; throws on a non-OK response. */
export async function listGroups(client: CyberArkClient): Promise<LiveVaultGroup[]> {
  const res = await client.request('GET', '/UserGroups')
  if (!res.ok) throw new Error(`Failed to list Vault groups: ${cyberArkErrorMessage(res)}`)
  return parseCollectionArray<LiveVaultGroup>(res.body, ['value', 'UserGroups'])
}

/** Index Vault groups by their natural key (group name, lower-cased). */
export async function mapGroups(client: CyberArkClient): Promise<Map<string, LiveVaultGroup>> {
  const groups = await listGroups(client)
  const indexed = new Map<string, LiveVaultGroup>()
  const ids = new Set<string>()
  for (const group of groups) {
    if (typeof group?.groupName !== 'string' || !group.groupName.trim() || !validGroupId(group.id))
      throw Error('Incomplete Vault group identity.')
    const key = vaultGroupKey({groupName:group.groupName})
    if (indexed.has(key) || ids.has(String(group.id))) throw Error('Ambiguous Vault group inventory.')
    indexed.set(key,group)
    ids.add(String(group.id))
  }
  return indexed
}

export function validGroupId(id: unknown) {
  return typeof id === 'number' ? Number.isSafeInteger(id) && id > 0 : typeof id === 'string' && /^[1-9][0-9]*$/.test(id)
}

export function checkMembers(members: LiveGroupMember[] | undefined): asserts members is LiveGroupMember[] {
  if (!Array.isArray(members)) throw Error('Missing Vault group membership.')
  const seen = new Set<string>()
  for (const member of members) {
    const name = member?.username ?? member?.memberId
    if (typeof name !== 'string' || !name.trim() || !['vault','domain'].includes(member.memberType?.toLowerCase() ?? 'vault'))
      throw Error('Invalid Vault group member.')
    if (member.memberType?.toLowerCase() === 'domain' && !member.domainName?.trim())
      throw Error('Incomplete domain member.')
    const signature = liveMemberSignature(member)
    if (seen.has(signature)) throw Error('Ambiguous Vault group member.')
    seen.add(signature)
  }
}

/** An unreadable membership must never be interpreted as an empty group. */
export async function listGroupMembers(client: CyberArkClient, groupId: string): Promise<LiveGroupMember[]> {
  const res = await client.request('GET', `/UserGroups/${encodeURIComponent(groupId)}`, { query: { includeMembers: true } })
  if (!res.ok) throw Error('Failed to read Vault group membership (HTTP ' + res.status + ').')
  const parsed = parseJson<LiveVaultGroup & {nextLink?: string}>(res.body)
  if (!parsed || String(parsed.id) !== groupId || parsed.nextLink) throw Error('Incomplete or mismatched Vault group.')
  checkMembers(parsed.members)
  return parsed.members
}

function liveMemberSignature(m: LiveGroupMember): string {
  return groupMemberKey({ memberId: m.username ?? m.memberId ?? '', memberType: m.memberType ?? 'vault' })
}

/**
 * Reconcile a group's membership to `desired`, diffing against `live` by
 * their (memberId, memberType) signature. Adds every desired member missing
 * from live, removes every live member not in desired. Shared by deploy
 * (desired = spec) and rollback (desired = the captured prior list).
 */
export async function reconcileGroupMembers(client: CyberArkClient, groupId: string, desired: GroupMemberSpec[], live: LiveGroupMember[]): Promise<void> {
  const liveSignatures = new Set(live.map(liveMemberSignature))
  const desiredSignatures = new Set(desired.map((m) => groupMemberKey(m)))

  for (const member of desired) {
    if (liveSignatures.has(groupMemberKey(member))) continue
    const body: Record<string, unknown> = { memberId: member.memberId, memberType: member.memberType }
    if (member.domainName) body.domainName = member.domainName
    const res = await client.request('POST', `/UserGroups/${encodeURIComponent(groupId)}/Members`, { body })
    if (!res.ok) throw new Error(`Failed to add member "${member.memberId}" to group ${groupId}: ${cyberArkErrorMessage(res)}`)
  }
  for (const entry of live) {
    if (desiredSignatures.has(liveMemberSignature(entry))) continue
    const memberName = entry.username ?? entry.memberId
    if (!memberName) continue
    const res = await client.request('DELETE', `/UserGroups/${encodeURIComponent(groupId)}/Members/${encodeURIComponent(memberName)}`)
    if (res.status !== 404 && !res.ok) throw new Error(`Failed to remove member "${memberName}" from group ${groupId}: ${cyberArkErrorMessage(res)}`)
  }
}
