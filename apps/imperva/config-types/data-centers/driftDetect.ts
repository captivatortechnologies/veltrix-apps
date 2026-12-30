import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import {
  buildImpervaClient,
  DATA_CENTER_LIST_PATH,
  isApiSuccess,
  parseJson,
  type ImpervaEnvelope,
} from '../../lib/impervaApi'
import {
  dataCentersFromResponse,
  findDataCenter,
  findServer,
  readDataCenterFields,
  toBool,
  type DataCenterStatus,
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

  const dcsBySite = new Map<string, DataCenterStatus[]>()
  const loadDcs = async (siteId: string): Promise<DataCenterStatus[] | null> => {
    if (dcsBySite.has(siteId)) return dcsBySite.get(siteId) ?? null
    try {
      const res = await client.post(DATA_CENTER_LIST_PATH, { site_id: siteId })
      const json = parseJson<ImpervaEnvelope>(res.body)
      if (!res.ok || !isApiSuccess(json)) return null
      const dcs = dataCentersFromResponse(json)
      dcsBySite.set(siteId, dcs)
      return dcs
    } catch {
      return null
    }
  }

  for (const item of items) {
    const fields = readDataCenterFields(item.fields)
    if (!fields.siteId || !fields.name) continue

    const dcs = await loadDcs(fields.siteId)
    if (!dcs) {
      checkedAll = false
      continue
    }
    const match = findDataCenter(dcs, fields.name)
    const label = `${fields.name} (site ${fields.siteId})`
    if (!match) {
      diffs.push({ field: label, expected: 'present', actual: 'missing', severity: 'warning' })
      continue
    }

    const liveContentOnly = toBool(match.contentOnly, false)
    if (liveContentOnly !== fields.isContentOnly) {
      diffs.push({
        field: `${label}.isContentOnly`,
        expected: String(fields.isContentOnly),
        actual: String(liveContentOnly),
        severity: 'warning',
      })
    }
    const liveEnabled = toBool(match.enabled, true)
    if (liveEnabled !== fields.isEnabled) {
      diffs.push({
        field: `${label}.isEnabled`,
        expected: String(fields.isEnabled),
        actual: String(liveEnabled),
        severity: 'warning',
      })
    }

    const liveServers = match.servers ?? []
    for (const server of fields.servers) {
      const liveServer = findServer(liveServers, server.address)
      if (!liveServer) {
        diffs.push({
          field: `${label}.servers[${server.address}]`,
          expected: 'present',
          actual: 'missing',
          severity: 'warning',
        })
        continue
      }
      const liveStandby = toBool(liveServer.isStandBy, false)
      if (liveStandby !== server.isStandby) {
        diffs.push({
          field: `${label}.servers[${server.address}].isStandby`,
          expected: String(server.isStandby),
          actual: String(liveStandby),
          severity: 'warning',
        })
      }
      const liveServerEnabled = toBool(liveServer.enabled, true)
      if (liveServerEnabled !== server.isEnabled) {
        diffs.push({
          field: `${label}.servers[${server.address}].isEnabled`,
          expected: String(server.isEnabled),
          actual: String(liveServerEnabled),
          severity: 'warning',
        })
      }
    }

    const declaredAddresses = new Set(fields.servers.map((s) => s.address.toLowerCase()))
    for (const liveServer of liveServers) {
      const address = String(liveServer.address ?? '').trim()
      if (address && !declaredAddresses.has(address.toLowerCase())) {
        diffs.push({
          field: `${label}.servers[${address}]`,
          expected: 'absent',
          actual: 'present (undeclared)',
          severity: 'info',
        })
      }
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(checkedAll ? {} : { checked: false }) }
}
