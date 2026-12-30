import { parse } from 'yaml'

// The API injects default fields on write. Compare every managed key and the
// entire membership of each declared array. Treat extra role grants as drift.
export function matchesManaged(expected: unknown, actual: unknown): boolean {
  if (Array.isArray(expected))
    return (
      Array.isArray(actual) &&
      expected.length === actual.length &&
      expected.every((item, index) => matchesManaged(item, actual[index]))
    )
  if (!expected || typeof expected !== 'object') return Object.is(expected, actual)
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false
  const record = actual as Record<string, unknown>
  return Object.entries(expected).every(
    ([key, value]) => Object.prototype.hasOwnProperty.call(record, key) && matchesManaged(value, record[key]),
  )
}

export function resourceMatches(expected: string, live: string) {
  const decode = (source: string) => {
    const item = parse(source, { maxAliasCount: 0, schema: 'core' })
    if (!item?.kind || !item.metadata?.name || !item.version || !item.spec || typeof item.spec !== 'object')
      throw new Error('Missing Teleport resource content')
    return item
  }
  const a = decode(expected),
    b = decode(live)
  if (a.kind !== b.kind || a.metadata.name !== b.metadata.name || a.version !== b.version) return false
  if (a.kind === 'role') {
    for (const key of ['allow', 'deny']) {
      if (!matchesManaged(b.spec[key] ?? {}, a.spec[key] ?? {})) return false
    }
  }
  return matchesManaged(a.spec, b.spec)
}
