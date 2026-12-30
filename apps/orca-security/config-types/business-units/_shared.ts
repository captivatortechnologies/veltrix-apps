// Orca business_units uses combined_filter with a config rule tree.
// The canvas manages one some leaf per business unit. The provider's
// orcasecurity/business_unit/config.go defines the variable names.
import { normalizeStringList, type ReconcileData, type ReconcileEntry } from '../../lib/reconcile'

/** Valid Orca business-unit criticality values (mirror canvas.yaml). */
export const CRITICALITIES = new Set<string>(['low', 'medium', 'high', 'critical'])

export const BU_FILTER_JSON_KEY: Record<string, string> = {
  cloud_providers: 'CloudProviders',
  cloud_vendor_id: 'CloudVendorIDs',
  custom_tags: 'CustomTags',
  cloud_tags: 'InventoryTags',
  cloud_account_tags: 'AccountTags',
}

export interface OrcaBusinessUnit {
  id?: string
  name?: string
  bu_type?: string
  config?: { some?: Record<string, string[]> }
  global_filter?: boolean
  business_criticality?: string
  owner_team?: string
  application?: string
  contact_emails?: string[]
  deployment_stages?: string[]
  [key: string]: unknown
}

export type BusinessUnitRollbackEntry = ReconcileEntry<OrcaBusinessUnit>
export type BusinessUnitRollbackData = ReconcileData<OrcaBusinessUnit>

export function buildBusinessUnitBody(fields: Record<string, unknown>): OrcaBusinessUnit {
  const body: OrcaBusinessUnit = {
    name: String(fields.name ?? '').trim(),
    business_criticality: String(fields.businessCriticality ?? '').trim(),
    owner_team: String(fields.ownerTeam ?? '').trim(),
    application: String(fields.application ?? '').trim(),
    contact_emails: normalizeStringList(fields.contactEmails),
    deployment_stages: normalizeStringList(fields.deploymentStages),
  }

  const filterType = String(fields.filterType ?? '').trim()
  const jsonKey = BU_FILTER_JSON_KEY[filterType]
  const filterValues = normalizeStringList(fields.filterValues)
  if (!Object.prototype.hasOwnProperty.call(BU_FILTER_JSON_KEY, filterType) || !filterValues.length)
    throw Error('Orca business units require a scope with values')
  body.bu_type = 'combined_filter'
  body.config = { some: { [jsonKey]: filterValues } }
  return body
}

export function filterKeyOf(bu?: OrcaBusinessUnit | null) {
  const some = bu?.config?.some
  if (!some || Object.keys(bu!.config!).length !== 1 || Object.keys(some).length !== 1) return undefined
  const key = Object.keys(some)[0]
  if (
    !Object.values(BU_FILTER_JSON_KEY).includes(key) ||
    !Array.isArray(some[key]) ||
    !some[key].length ||
    some[key].some((v) => typeof v !== 'string' || !v.trim())
  )
    return undefined
  return key
}
export function filterValuesOf(bu?: OrcaBusinessUnit | null): string[] {
  const k = filterKeyOf(bu)
  return k ? bu!.config!.some![k] : []
}
