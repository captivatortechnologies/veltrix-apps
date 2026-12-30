import type { QRadarClient, QRadarResponse } from './qradar'

const sets = '/reference_data_collections/sets'
const entries = '/reference_data_collections/set_entries'
const invalid = (message: string): QRadarResponse => ({ status: 502, ok: false, body: message })
const missing: QRadarResponse = { status: 404, ok: false, body: 'Reference set absent' }
const validId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
function decode(body: string) {
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}
// A 404 for a collection endpoint means the API is unavailable. Only a
// successful empty name search means deployment may create a new set.
const failure = (res: QRadarResponse) =>
  res.status === 404 ? invalid('Reference data collections API unavailable') : res

export class ReferenceSets {
  private readonly snapshots = new Map<string, { id: number; values: Map<string, number> }>()
  constructor(private readonly client: Pick<QRadarClient, 'request'>) {}
  id(name: string) {
    return this.snapshots.get(name)?.id
  }
  async read(name: string): Promise<QRadarResponse> {
    this.snapshots.delete(name)
    const query = encodeURIComponent('name=' + JSON.stringify(name))
    const res = await this.client.request('GET', sets + '?filter=' + query, { range: 'items=0-1' })
    if (!res.ok) return failure(res)
    const data = decode(res.body)
    if (!Array.isArray(data)) return invalid('Invalid QRadar set list')
    if (data.length === 0) return missing
    const row = data[0]
    if (
      data.length !== 1 ||
      !validId(row?.id) ||
      row.name !== name ||
      !row.entry_type ||
      !Number.isSafeInteger(row.number_of_entries) ||
      row.number_of_entries < 0
    )
      return invalid('Ambiguous or incomplete QRadar set')
    const values = new Map<string, number>()
    const ids = new Set<number>()
    while (values.size < row.number_of_entries) {
      const page = await this.client.request(
        'GET',
        entries + '?filter=' + encodeURIComponent('collection_id=' + row.id) + '&sort=id',
        { range: 'items=' + values.size + '-' + (values.size + 999) },
      )
      if (!page.ok) return failure(page)
      const items = decode(page.body)
      if (!Array.isArray(items) || !items.length || items.length + values.size > row.number_of_entries)
        return invalid('Incomplete set entries')
      for (const item of items) {
        if (
          !validId(item?.id) ||
          item.collection_id !== row.id ||
          typeof item.value !== 'string' ||
          values.has(item.value) ||
          ids.has(item.id)
        )
          return invalid('Invalid or ambiguous set entry')
        values.set(item.value, item.id)
        ids.add(item.id)
      }
    }
    this.snapshots.set(name, { id: row.id, values })
    return {
      ...res,
      body: JSON.stringify({
        name,
        element_type: row.entry_type,
        data: Array.from(values.keys(), (value) => ({ value })),
      }),
    }
  }
  async create(name: string, entry_type: string) {
    const res = await this.client.request('POST', sets, { body: { name, entry_type } })
    if (!res.ok) return res
    const row = decode(res.body)
    if (!validId(row?.id) || row.name !== name || row.entry_type !== entry_type)
      return invalid('Unconfirmed set creation')
    this.snapshots.set(name, { id: row.id, values: new Map() })
    return res
  }
  async add(name: string, value: string) {
    const id = this.id(name)
    if (!id) return invalid('Missing set ID')
    return this.client.request('POST', entries, { body: { collection_id: id, value } })
  }
  async remove(name: string, value: string) {
    const id = this.snapshots.get(name)?.values.get(value)
    if (!id) return invalid('Missing entry ID')
    return this.client.request('DELETE', entries + '/' + id)
  }
  async delete(name: string, expected?: number) {
    const res = await this.read(name)
    if (!res.ok) return res
    const id = this.id(name)
    if (!id || !expected || id !== expected) return invalid('Set ID missing or changed, refusing deletion')
    return this.client.request('DELETE', sets + '/' + id)
  }
}
