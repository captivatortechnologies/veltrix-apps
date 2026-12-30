import { auth0Fetch, bearer, buildApiBase } from '../lib/auth0Api'

export const sections = {
  roles: 'user-roles',
  permissions: 'user-permissions',
  groups: 'enterprise-groups',
  organizations: 'organization-members',
  memberRoles: 'organization-member-roles',
} as const

export type Section = keyof typeof sections
type Row = Record<string, unknown>
type Read = (url: string) => Promise<{ status: number; ok: boolean; body: string }>

export class DirectoryError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
const text = (v: unknown) => typeof v === 'string' ? v : ''
function required(value: unknown) {
  if (!text(value)) throw new Error('Missing Auth0 field')
  return text(value)
}

function sources(row: Row) {
  if (!Array.isArray(row.sources)) return []
  const values = row.sources.map(s => typeof s === 'string' ? s : text(s?.source_type || s?.type))
  return [...new Set(values.map(s => s.toLowerCase()).filter(s => ['direct', 'role', 'group', 'group_role'].includes(s)))]
}

export function projectAccess(kind: Section, row: Row) {
  if (kind === 'permissions') {
    const name = required(row.permission_name)
    const api = required(row.resource_server_identifier)
    return { id: JSON.stringify([api, name]), name, api, detail: text(row.resource_server_name) || api, sources: sources(row) }
  }
  const id = required(row.id)
  const name = required(row.name)
  if (kind === 'organizations') return { id, name: text(row.display_name) || name, detail: row.display_name ? name : '' }
  if (kind === 'groups') return { id, name, detail: text(row.connection_id) }
  return { id, name, detail: text(row.description), sources: sources(row) }
}

// Follow vendor cursors only as escaped parameters. Bound the work for one expanded profile.
export async function readAccess(kind: Section, userId: string, orgId: string | undefined, domain: string, token: string,
  read: Read = url => auth0Fetch(url, { headers: bearer(token), timeoutMs: 9000 }), apiIdentifier?: string) {
  if (!userId.trim() || /^\.{1,2}$/.test(userId) || (kind === 'memberRoles' && !/^org_[\w-]+$/.test(orgId || '')))
    throw new DirectoryError(400, 'Select a valid user and organization.')
  const base = buildApiBase(domain)
  const user = encodeURIComponent(userId)
  const effective = kind === 'roles' || (kind === 'permissions' && !!apiIdentifier)
  const list = kind === 'memberRoles' ? 'roles' : kind
  const path = kind === 'memberRoles' ? '/organizations/' + orgId + '/members/' + user + '/roles' : '/users/' + user + '/'
  const rows = []
  const seen = new Set<string>()
  let cursor = ''
  let fallback = false
  const started = Date.now()
  for (let page = 0; page < 10 && Date.now() - started < 12000; page++) {
    const offset = kind === 'memberRoles' || fallback || (kind === 'permissions' && !effective)
    const query = offset ? '?per_page=50&page=' + page : '?take=50' + (cursor ? '&from=' + encodeURIComponent(cursor) : '')
    const suffix = kind === 'memberRoles' ? '' : (effective && !fallback ? 'effective-' : '') + list
    const api = kind === 'permissions' && apiIdentifier ? '&resource_server_identifier=' + encodeURIComponent(apiIdentifier) : ''
    const result = await read(base + path + suffix + query + api)
    if (!result.ok) {
      if (kind === 'roles' && effective && !fallback && !page && [403, 404, 501].includes(result.status)) {
        // Older tenants can still show direct roles and non-group permissions.
        fallback = true
        page = -1
        continue
      }
      if (result.status === 429) throw new DirectoryError(429, 'Auth0 rate limit reached. Try again shortly.')
      if (result.status === 403 || result.status === 501 || (kind === 'groups' && result.status === 404)) {
        const scope = kind === 'groups' ? 'groups' : kind === 'memberRoles' ? 'organization_member_roles' :
          kind === 'organizations' ? 'organizations' : kind === 'roles' ? 'roles' : apiIdentifier ? 'user_effective_permissions' : 'users'
        throw new DirectoryError(403, 'Unavailable. Check tenant support and read:' + scope + '.')
      }
      if (result.status === 404) throw new DirectoryError(404, 'User or membership no longer available. Sync again.')
      throw new DirectoryError(502, 'Auth0 could not return this access information.')
    }
    const data = JSON.parse(result.body)
    const items = Array.isArray(data) ? data : data[list]
    if (!Array.isArray(items)) throw new Error('Invalid access response')
    rows.push(...items.map((item: Row) => projectAccess(kind, item)))
    if (offset || Array.isArray(data)) {
      if (items.length < 50) return { rows, fallback, truncated: false }
      if (!offset) break
    } else {
      if (!data.next) return { rows, fallback, truncated: false }
      if (typeof data.next !== 'string' || seen.has(data.next)) throw new Error('Invalid access cursor')
      cursor = data.next
      seen.add(cursor)
    }
  }
  return { rows, fallback, truncated: true }
}
