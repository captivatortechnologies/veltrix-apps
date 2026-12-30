import { getJson, SoarHttpError } from '../../lib/soarApi'

export function usableListId(id: unknown): id is number | string {
  return typeof id === 'number'
    ? Number.isSafeInteger(id) && id > 0
    : typeof id === 'string' && /^[1-9]\d*$/.test(id)
}

export async function readList(base: string, headers: Record<string, string>, name: string) {
  if (!name.trim() || name === '.' || name === '..') throw Error('Invalid custom list name')
  try {
    const row = await getJson<{
      id: unknown
      name?: string
      content?: unknown
      truncated?: boolean
      next?: unknown
    }>(base + '/rest/decided_list/' + encodeURIComponent(name), headers)
    if (
      !usableListId(row?.id) ||
      row.truncated ||
      row.next ||
      !Array.isArray(row.content) ||
      row.content.some((cells) => !Array.isArray(cells) || cells.some((cell) => typeof cell !== 'string')) ||
      (row.name != null && row.name.toLowerCase() !== name.toLowerCase()) ||
      (row.name == null && /^\d+$/.test(name))
    )
      throw Error('Incomplete or mismatched custom list')
    return { id: row.id, content: row.content as string[][] }
  } catch (err) {
    if (err instanceof SoarHttpError && err.status === 404) return null
    throw err
  }
}
