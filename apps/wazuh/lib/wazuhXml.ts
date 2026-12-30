import type {
  DeployContext,
  DeployResult,
  DriftContext,
  DriftDiff,
  DriftResult,
  RollbackContext,
  RollbackResult,
  HealthCheckContext,
  HealthCheckResult,
} from '@veltrixsecops/app-sdk'
import { getToken, bearerHeader, wazuhRequest, type WazuhResponse } from './wazuhApi'

type Kind = 'rules' | 'decoders' | 'groups' | 'manager'
const fields = { rules: 'rulesXml', decoders: 'decodersXml', groups: 'agentConf', manager: 'ossecConfXml' }

export function accepted(res: WazuhResponse) {
  if (!res.ok) throw new Error('Wazuh returned HTTP ' + res.status)
  const result = JSON.parse(res.body)
  const data = result?.data
  if (result?.error !== 0 || data?.total_failed_items || data?.failed_items?.length)
    throw new Error('Wazuh did not complete the operation')
  return data?.affected_items as Record<string, string>[] | undefined
}

export function rawSnapshot(kind: Kind, res: WazuhResponse): string | null {
  // Raw endpoints can still return a JSON error envelope with HTTP 200.
  const root = { rules: 'group', decoders: 'decoder', groups: 'agent_config', manager: 'ossec_config' }[kind]
  const xml = res.body
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()
    .replace(/^<\?xml[^>]*>\s*/, '')
  if (res.ok && new RegExp('^<' + root + '\\b').test(xml) && xml.endsWith('</' + root + '>')) return res.body
  const response = JSON.parse(res.body)
  if (kind === 'groups' && res.status === 404 && response?.error === 1710) return null
  const data = response?.data
  if (
    (kind === 'rules' || kind === 'decoders') &&
    res.ok &&
    data?.total_affected_items === 0 &&
    data?.total_failed_items === 1 &&
    data?.failed_items?.length === 1 &&
    data.failed_items[0]?.error?.code === (kind === 'rules' ? 1415 : 1503)
  )
    return null
  throw new Error('Unexpected Wazuh snapshot')
}

function pathFor(kind: Kind, name: string) {
  if (kind === 'manager') return '/manager/configuration'
  if (
    !/^[a-zA-Z0-9._-]+$/.test(name) ||
    name === '.' ||
    name === '..' ||
    (kind !== 'groups' && !name.endsWith('.xml'))
  )
    throw new Error('Invalid resource name')
  return kind === 'groups' ? '/groups/' + name : '/' + kind + '/files/' + name
}

export const comparable = (s: string) =>
  s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .trim()

async function connect(ctx: DeployContext | RollbackContext | DriftContext | HealthCheckContext) {
  if (!ctx.credential) throw new Error('Missing credentials')
  const { baseUrl, token } = await getToken(
    ctx.component,
    ctx.connectivity,
    ctx.connectivityProvider,
    ctx.credential,
  )
  const send = (path: string, method = 'GET', body?: string, contentType = 'application/octet-stream') =>
    wazuhRequest(baseUrl + path, {
      method,
      body,
      headers: { ...bearerHeader(token), ...(body ? { 'Content-Type': contentType } : {}) },
    })
  const read = async (kind: Kind, name: string) =>
    rawSnapshot(
      kind,
      await send(pathFor(kind, name) + (kind === 'groups' ? '/files/agent.conf' : '') + '?raw=true'),
    )
  return {
    read,
    status: async () => accepted(await send('/manager/status')),
    async create(name: string) {
      accepted(await send('/groups', 'POST', JSON.stringify({ group_id: name }), 'application/json'))
    },
    async remove(kind: Kind, name: string) {
      if (kind === 'manager') throw new Error('Cannot remove manager configuration')
      const path = pathFor(kind, name)
      if ((await read(kind, name)) === null) return
      accepted(await send(kind === 'groups' ? '/groups?groups_list=' + name : path, 'DELETE'))
      if ((await read(kind, name)) !== null) throw new Error('Removal not confirmed')
    },
    async put(kind: Kind, name: string, xml: string, overwrite: boolean) {
      const suffix =
        kind === 'groups' ? '/configuration' : kind === 'manager' ? '' : '?overwrite=' + overwrite
      accepted(
        await send(
          pathFor(kind, name) + suffix,
          'PUT',
          xml,
          kind === 'groups' ? 'application/xml' : 'application/octet-stream',
        ),
      )
    },
    async verify(kind: Kind, name: string, xml: string) {
      const live = await read(kind, name)
      if (live === null || (xml && comparable(live) !== comparable(xml))) throw new Error('Content differs')
    },
    async reload() {
      const nodes = accepted(await send('/manager/configuration/validation'))
      if (!nodes?.length || !nodes.every((node) => node.status === 'OK')) throw new Error('Validation failed')
      accepted(await send('/manager/restart', 'PUT'))
    },
  }
}

export async function managerHealth(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const start = Date.now()
  let healthy = false
  let message = 'Unable to verify Wazuh manager status. Check credentials and API access.'
  try {
    const nodes = await (await connect(ctx)).status()
    healthy = !!nodes?.length && nodes.every((node) => node['wazuh-analysisd'] === 'running')
    message = healthy ? 'Wazuh analysis is running.' : 'Wazuh analysis is not confirmed running.'
  } catch {
    /* Avoid exposing response bodies or credentials. */
  }
  return {
    healthy,
    score: healthy ? 100 : 0,
    checks: [{ name: 'wazuh_manager_reachable', passed: healthy, message, latencyMs: Date.now() - start }],
  }
}

function targets(kind: Kind, ctx: DeployContext | DriftContext) {
  const rows = ctx.canvas.items ?? ctx.canvas.sections ?? []
  const entries = new Map<string, string>()
  for (const { fields: row } of rows) {
    const name =
      kind === 'manager'
        ? 'ossec.conf'
        : String(row[kind === 'groups' ? 'groupName' : 'filename'] ?? '').trim()
    pathFor(kind, name)
    const xml = String(row[fields[kind]] ?? '')
    if (!xml.trim() && kind !== 'groups') throw new Error('Empty XML')
    entries.set(name, xml.trim() ? xml : '')
    if (kind === 'manager') break
  }
  if (!entries.size) throw new Error('Empty configuration')
  return entries
}

type FileBackup = { filename: string; content: string | null }
type GroupBackup = { groupName: string; created: boolean; conf: string | null }

export async function deployXml(kind: Kind, ctx: DeployContext): Promise<DeployResult> {
  const backups: (FileBackup | GroupBackup)[] = []
  const applied: string[] = []
  const rollbackData: { previous: typeof backups | string | null } = {
    previous: kind === 'manager' ? null : backups,
  }
  let stage = 'authentication'
  try {
    const api = await connect(ctx)
    stage = 'snapshot'
    const plans = []
    // Read every baseline before changing anything. An unreadable object is never a new object.
    for (const [name, xml] of targets(kind, ctx)) plans.push({ name, xml, prior: await api.read(kind, name) })
    for (const { name, xml, prior } of plans) {
      stage = 'write'
      if (kind === 'groups') {
        if (prior === null) await api.create(name)
        if (prior === null || xml) backups.push({ groupName: name, created: prior === null, conf: prior })
        if (xml) await api.put(kind, name, xml, true)
      } else {
        await api.put(kind, name, xml, prior !== null)
        if (kind === 'manager') rollbackData.previous = prior
        else backups.push({ filename: name, content: prior })
      }
      stage = 'read-back'
      await api.verify(kind, name, xml)
      applied.push(name)
    }
    if (kind !== 'groups') {
      stage = 'manager validation or restart'
      await api.reload()
    }
    return {
      success: true,
      message:
        'Verified ' +
        applied.length +
        ' Wazuh resource(s).' +
        (kind !== 'groups' ? ' Manager restart requested.' : ''),
      artifacts: { applied },
      rollbackData,
    }
  } catch {
    return {
      success: false,
      message: 'Wazuh deployment failed during ' + stage + '. Check manager status and permissions.',
      artifacts: { applied },
      rollbackData,
    }
  }
}

export async function rollbackXml(kind: Kind, ctx: RollbackContext): Promise<RollbackResult> {
  const prior = (ctx.rollbackData as { previous?: string | (FileBackup | GroupBackup)[] } | undefined)
    ?.previous
  try {
    const api = await connect(ctx)
    if (kind === 'manager') {
      if (typeof prior !== 'string' || !prior.trim())
        return { success: false, message: 'Missing ossec.conf snapshot.' }
      await api.put(kind, 'ossec.conf', prior, true)
      await api.verify(kind, 'ossec.conf', prior)
      await api.reload()
    } else {
      if (!Array.isArray(prior)) throw new Error('No snapshot')
      for (const entry of [...prior].reverse()) {
        const group = 'groupName' in entry
        if (group !== (kind === 'groups')) throw new Error('Invalid snapshot')
        const name = group ? entry.groupName : entry.filename
        const xml = group ? entry.conf : entry.content
        if (group ? entry.created === true : xml === null) await api.remove(kind, name)
        else if (typeof xml === 'string' && xml.trim()) {
          await api.put(kind, name, xml, true)
          await api.verify(kind, name, xml)
        } else throw new Error('Incomplete snapshot')
      }
    }
    return {
      success: true,
      message:
        'Verified restoration.' +
        (kind === 'rules' || kind === 'decoders' ? ' Restart the manager to reload the restored files.' : ''),
    }
  } catch {
    return {
      success: false,
      message: 'Wazuh restoration could not be verified. Inspect manager state before retrying.',
    }
  }
}

export async function driftXml(kind: Kind, ctx: DriftContext): Promise<DriftResult> {
  const diffs: DriftDiff[] = []
  let checked = true
  try {
    const api = await connect(ctx)
    for (const [name, xml] of targets(kind, ctx)) {
      try {
        const live = await api.read(kind, name)
        if (live === null || (xml && comparable(xml) !== comparable(live)))
          diffs.push({
            field: name,
            expected: 'Deployed configuration',
            actual: live === null ? 'Missing' : 'Content differs',
            severity: 'warning',
          })
      } catch {
        checked = false
      }
    }
  } catch {
    checked = false
  }
  return { checked, hasDrift: diffs.length > 0, diffs }
}
