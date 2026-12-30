import { getJson, sendJson } from '../../lib/auth0Api'

// https://auth0.com/docs/api/management/v2/connections/get-connection-clients
// Enabled clients use cursor pagination, unlike the connections list.
export async function enabledClients(base: string, id: string, token: string): Promise<string[]> {
  const url = base + '/connections/' + encodeURIComponent(id) + '/clients'
  const ids = new Set<string>()
  const cursors = new Set<string>()
  let cursor = ''
  for (;;) {
    const page = await getJson<{ clients: { client_id: string }[]; next?: string }>(
      url + '?take=100' + (cursor ? '&from=' + encodeURIComponent(cursor) : ''), token,
    )
    if (!Array.isArray(page?.clients)) throw new Error('Invalid Auth0 connection client list')
    for (const client of page.clients) {
      if (typeof client?.client_id !== 'string' || !client.client_id) throw new Error('Invalid Auth0 client ID')
      ids.add(client.client_id)
    }
    if (page.next == null || page.next === '') return [...ids]
    if (typeof page.next !== 'string' || cursors.has(page.next)) throw new Error('Invalid connection client cursor')
    cursor = page.next
    cursors.add(cursor)
  }
}

// https://auth0.com/docs/api/management/v2/connections/patch-clients
// Send only changes. Disable obsolete associations before enabling new ones.
export async function reconcileClients(
  base: string, id: string, token: string, before: string[], desired: string[],
): Promise<void> {
  const from = new Set(before)
  const to = new Set(desired)
  const delta = [
    ...[...from].filter(key => !to.has(key)).map(client_id => ({ client_id, status: false })),
    ...[...to].filter(key => !from.has(key)).map(client_id => ({ client_id, status: true })),
  ]
  for (let i = 0; i < delta.length; i += 50) {
    await sendJson('PATCH', base + '/connections/' + encodeURIComponent(id) + '/clients', token, delta.slice(i, i + 50))
  }
}
