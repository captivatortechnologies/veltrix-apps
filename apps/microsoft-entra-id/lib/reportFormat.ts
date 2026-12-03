// Turns a Microsoft Graph report value into text a person can read in a table
// cell. Graph rows carry nested objects and arrays (sign-in status, audit
// targets, licence plans); a cell shows a short summary and the page offers
// the whole value separately.

export const EMPTY_VALUE = '—'
const CELL_LIMIT = 80
const LIST_PREVIEW = 3
const MAX_DEPTH = 2
const LABEL_KEYS = ['displayName', 'name', 'userPrincipalName', 'title'] as const
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/
const ACRONYMS: Record<string, string> = { id: 'ID', ids: 'IDs', ip: 'IP', sku: 'SKU', ttl: 'TTL', dns: 'DNS', url: 'URL', upn: 'UPN', os: 'OS' }

export interface DateFormat {
  locale?: string
  timeZone?: string
}

export interface ReportCell {
  /** What the table cell shows: short enough not to stretch the layout. */
  text: string
  /** True when the cell is a summary and the detail view holds more. */
  hasMore: boolean
}

type Dictionary = Record<string, unknown>

const isDictionary = (value: unknown): value is Dictionary => value !== null && typeof value === 'object' && !Array.isArray(value)

export const isNestedValue = (value: unknown): boolean => value !== null && typeof value === 'object'

export const isEmptyValue = (value: unknown): boolean =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0) || (isDictionary(value) && Object.keys(value).length === 0)

/** "userPrincipalName" -> "User principal name", "@odata.type" -> "Type", "skuId" -> "SKU ID". */
export function columnLabel(key: string): string {
  const words = key.replace(/^@odata\./, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_.]+/).filter(Boolean)
  const label = words.map((word) => ACRONYMS[word.toLowerCase()] ?? word.toLowerCase()).join(' ')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function formatDateTime(value: string, format: DateFormat = {}): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value
  return new Intl.DateTimeFormat(format.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: format.timeZone }).format(date)
}

function formatScalar(value: string | number | boolean | bigint, format: DateFormat): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'string' && ISO_DATE_TIME.test(value)) return formatDateTime(value, format)
  return String(value)
}

/** The name an object goes by: its display name, any "...Name" field, or failing those its id. */
function objectLabel(value: Dictionary): string | null {
  const named = LABEL_KEYS.map((key) => value[key]).find((candidate) => typeof candidate === 'string' && candidate !== '')
  if (typeof named === 'string') return named
  const suffixed = Object.entries(value).find(([key, candidate]) => /Name$/.test(key) && typeof candidate === 'string' && candidate !== '')
  if (suffixed) return suffixed[1] as string
  return typeof value.id === 'string' && value.id !== '' ? value.id : null
}

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`

function preview(parts: string[]): string {
  const shown = parts.slice(0, LIST_PREVIEW).join(', ')
  return parts.length > LIST_PREVIEW ? `${shown} +${parts.length - LIST_PREVIEW} more` : shown
}

function summarizeList(values: unknown[], format: DateFormat, depth: number): string {
  if (values.every((item) => !isNestedValue(item))) {
    return preview(values.filter((item) => !isEmptyValue(item)).map((item) => formatScalar(item as string | number | boolean, format)))
  }
  const labels = values.map((item) => (isDictionary(item) ? objectLabel(item) : null))
  if (depth < MAX_DEPTH && labels.every((label): label is string => label !== null)) return preview(labels)
  return plural(values.length, 'item')
}

function summarizeObject(value: Dictionary, format: DateFormat, depth: number): string {
  const label = objectLabel(value)
  if (label && (LABEL_KEYS.some((key) => value[key] === label) || Object.keys(value).length === 1)) return label
  const fields = Object.entries(value).filter(([, item]) => !isEmptyValue(item))
  if (depth >= MAX_DEPTH) return label ?? plural(fields.length, 'field')
  return preview(fields.map(([key, item]) => `${columnLabel(key)}: ${summarize(item, format, depth + 1)}`))
}

function summarize(value: unknown, format: DateFormat, depth: number): string {
  if (isEmptyValue(value)) return EMPTY_VALUE
  if (Array.isArray(value)) return summarizeList(value, format, depth)
  if (isDictionary(value)) return summarizeObject(value, format, depth)
  return formatScalar(value as string | number | boolean | bigint, format)
}

/** The full, untruncated one-line reading of a value. */
export const describeValue = (value: unknown, format: DateFormat = {}): string => summarize(value, format, 0)

export function reportCell(value: unknown, format: DateFormat = {}): ReportCell {
  const full = describeValue(value, format)
  const tooLong = full.length > CELL_LIMIT
  return {
    text: tooLong ? `${full.slice(0, CELL_LIMIT - 1).trimEnd()}…` : full,
    hasMore: tooLong || (isNestedValue(value) && !isEmptyValue(value)),
  }
}

/** Indented JSON for the detail view of a nested value. */
export const prettyJson = (value: unknown): string => JSON.stringify(value, null, 2)

/** What to call a row in headings and button labels. */
export function rowLabel(row: Dictionary, position: number): string {
  return objectLabel(row) ?? `Record ${position}`
}
