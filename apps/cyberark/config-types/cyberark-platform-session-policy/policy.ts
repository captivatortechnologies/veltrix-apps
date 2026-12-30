import { cyberArkErrorMessage, parseCollectionArray, parseJson, type CyberArkClient } from '../../lib/cyberark'
import type { LiveSessionPolicy } from './validate'

// The policy operation takes the target's integer ID, not the user-facing PlatformID.
// https://knowledgebase.paloaltonetworks.com/KCSArticleDetail?id=kA1hj0000001PUKCA2&lang=en_US
function targetId(value: unknown) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value)
  if (typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value) &&
      (value.length < 19 || value <= '9223372036854775807')) return value
  throw Error('Invalid or imprecise numeric target ID.')
}

async function inventory(client: CyberArkClient) {
  const res = await client.request('GET', '/Platforms/Targets')
  if (!res.ok) throw Error('Failed to read platforms: ' + cyberArkErrorMessage(res))
  const platforms = parseCollectionArray<Record<string, unknown>>(res.body, ['Platforms'])
  const names = new Map<string, string>()
  const ids = new Set<string>()
  for (const platform of platforms) {
    const name = platform?.PlatformID
    const id = targetId(platform?.ID)
    if (typeof name !== 'string' || !name.trim() || names.has(name.trim().toLowerCase()) || ids.has(id))
      throw Error('Invalid or ambiguous target platform inventory.')
    names.set(name.trim().toLowerCase(), id)
    ids.add(id)
  }
  return names
}

// Share one inventory within a handler invocation only. Revalidate on every rollback.
export function platformResolver(client: CyberArkClient) {
  let pending: Promise<Map<string, string>> | undefined
  return async (name: string, pinned?: string) => {
    pending ??= inventory(client)
    const id = (await pending).get(name.trim().toLowerCase())
    if (!id) throw Error('Target platform not found: ' + name)
    if (pinned !== undefined && id !== pinned) throw Error('The target platform ID has changed. Verify the target before restoring.')
    return id
  }
}

export function policyPath(id: string) {
  return '/Platforms/Targets/' + targetId(id) + '/PrivilegedSessionManagement'
}

export function checkPolicy(policy: LiveSessionPolicy | null): asserts policy is LiveSessionPolicy {
  if (!policy || typeof policy.PSMServerId !== 'string' || !policy.PSMServerId.trim() ||
      (policy.PSMServerName != null && typeof policy.PSMServerName !== 'string') ||
      (policy.PSMConnectors !== undefined && !Array.isArray(policy.PSMConnectors))) throw Error('Incomplete session policy.')
  const seen = new Set<string>()
  for (const connector of policy.PSMConnectors ?? []) {
    const id = connector?.PSMConnectorID
    if (typeof id !== 'string' || !id.trim() || seen.has(id) || typeof connector.Enabled !== 'boolean')
      throw Error('Invalid or ambiguous session connector.')
    seen.add(id)
  }
}

export async function getSessionPolicy(client: CyberArkClient, id: string) {
  const res = await client.request('GET', policyPath(id))
  if (!res.ok) throw Error('Failed to read session policy: ' + cyberArkErrorMessage(res))
  const policy = parseJson<LiveSessionPolicy>(res.body)
  checkPolicy(policy)
  return policy
}
