/** Current canvases emit rows. Older snapshots stored a plain object. */
export function keyValueEntries(raw: unknown): [string, unknown][] {
  if (!raw || typeof raw !== 'object') return []
  if (!Array.isArray(raw)) return Object.entries(raw)
  const entries: [string, unknown][] = []
  for (const row of raw) {
    if (row && typeof row.key === 'string') entries.push([row.key, row.value])
  }
  return entries
}
