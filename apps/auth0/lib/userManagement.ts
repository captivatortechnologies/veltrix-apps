import { randomBytes, randomUUID } from 'node:crypto'
import type {
  PipelineContext,
  DeployContext,
  RollbackContext,
  HealthCheckContext,
  DriftContext,
  DriftDiff,
} from '@veltrixsecops/app-sdk'
import {
  resolveDomain,
  buildApiBase,
  resolveClientCredentials,
  fetchManagementToken,
  getJson,
  sendJson,
  deleteResource,
  listAllPages,
} from './auth0Api'
import { readString } from './fields'

type Fields = Record<string, unknown>
type User = {
  user_id: string
  name?: string
  nickname?: string
  blocked?: boolean
  email?: string
  logins_count?: number
  email_verified?: boolean
  identities?: { connection: string }[]
  app_metadata?: Fields
  user_metadata?: Fields
}
type Type =
  | 'enterprise-groups'
  | 'users'
  | 'user-roles'
  | 'user-permissions'
  | 'organization-members'
  | 'organization-member-roles'
type Access = { base: string; token: string }
type Receipt = {
  kind: Type
  userId: string
  before?: Fields
  marker?: string
  previous?: boolean
  changed?: boolean
  link?: string
}

function parse(ctx: PipelineContext, kind: Type) {
  const items = ctx.canvas.items ?? ctx.canvas.sections ?? []
  if (items.length !== 1) throw Error('Declare one user or assignment per change.')
  const f = items[0].fields
  const get = (key: string) => readString(f[key])
  const group = kind === 'enterprise-groups'
  const id = get(group ? 'group_id' : 'user_id')
  if (group && !/^[\w-]{18,26}$/.test(id)) throw Error('Enter the Auth0 ID for the synced enterprise group.')
  if (!group && !/^[^|\s/?#]+\|[^\s/?#]{1,240}$/.test(id))
    throw Error('Enter an exact Auth0 user ID including the provider prefix.')
  const org = get('organization_id'),
    role = get('role_id')
  if (group && !['tenant', 'organization'].includes(get('scope'))) throw Error('Select the group assignment scope.')
  if (group && get('scope') === 'tenant' && org) throw Error('Clear the organization ID for tenant roles.')
  if (
    (kind.startsWith('organization-') || (group && get('scope') === 'organization')) &&
    !/^org_[\w-]{5,100}$/.test(org)
  )
    throw Error('Enter a valid org_ ID.')
  if ((group || kind.endsWith('-roles')) && !/^rol_[\w-]{5,100}$/.test(role)) throw Error('Enter a valid rol_ ID.')
  const permission = { resource_server_identifier: get('api_identifier'), permission_name: get('permission_name') }
  if (kind === 'user-permissions' && (!permission.resource_server_identifier || !permission.permission_name))
    throw Error('Both the API identifier and the permission name are required.')
  if (kind !== 'users' && !['present', 'absent'].includes(get('state'))) throw Error('Select assigned or removed.')
  const create = kind === 'users' && get('operation') === 'create'
  const patch: Fields = {}
  if (kind === 'users') {
    if (!['create', 'update'].includes(get('operation'))) throw Error('Select create or update.')
    if (Object.keys(f).some((k) => /password|secret|token/i.test(k)))
      throw Error('Do not include credentials in a canvas.')
    for (const key of ['name', 'nickname']) {
      if (get(key).length > 150) throw Error('Profile values must be 150 characters or fewer.')
      if (get(key)) patch[key] = get(key)
    }
    if (get('access') && !['keep', 'block', 'unblock'].includes(get('access'))) throw Error('Invalid account status.')
    if (get('access') === 'block' || get('access') === 'unblock') patch.blocked = get('access') === 'block'
    if (create) {
      if (
        !/^auth0\|[A-Za-z0-9_-]{4,64}$/.test(id) ||
        !get('connection') ||
        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(get('email'))
      )
        throw Error('A new database user needs an auth0| ID, database connection and email.')
      if (patch.blocked === false) throw Error('Provision accounts blocked. Unblock in a separate review.')
      patch.blocked = true
    } else if (get('email') || get('connection')) throw Error('Email and connection are for creation only.')
    if (get('metadata_key') || get('metadata_value')) {
      const key = get('metadata_key')
      if (
        !/^[a-zA-Z][\w-]{0,63}$/.test(key) ||
        ['constructor', 'prototype'].includes(key) ||
        /password|secret|token/i.test(key) ||
        !get('metadata_value')
      )
        throw Error('Enter a non-sensitive user metadata key and a text value.')
      patch.user_metadata = { [key]: get('metadata_value') }
    }
    if (!Object.keys(patch).length) throw Error('Choose a profile field, metadata value or account status to change.')
  }
  return {
    kind,
    id,
    org,
    role,
    permission,
    present: get('state') === 'present',
    create,
    patch,
    connection: get('connection'),
    email: get('email'),
  }
}
type Spec = ReturnType<typeof parse>

async function access(ctx: DeployContext | HealthCheckContext | DriftContext | RollbackContext): Promise<Access> {
  const domain = resolveDomain(ctx.component, ctx.connectivity, ctx.connectivityProvider)
  const creds = resolveClientCredentials(ctx.credential)
  if (!creds) throw Error('Connection credentials required.')
  const { accessToken } = await fetchManagementToken({
    domain,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
  })
  return { base: buildApiBase(domain), token: accessToken }
}
const userPath = (a: Access, s: Spec) => a.base + '/users/' + encodeURIComponent(s.id)
async function profile(a: Access, s: Spec) {
  const user = await getJson<User>(userPath(a, s), a.token)
  if (user.user_id !== s.id) throw Error('User identity mismatch.')
  return user
}
function before(user: User, patch: Fields): Fields {
  const snapshot: Fields = {}
  for (const key of Object.keys(patch)) {
    if (key === 'user_metadata') {
      const k = Object.keys(patch.user_metadata as Fields)[0]
      const old = user.user_metadata?.[k] ?? null
      if (old !== null && typeof old !== 'string') throw Error('Metadata must be a text value.')
      snapshot[key] = { [k]: old }
    } else if (key === 'blocked') snapshot.blocked = user.blocked ?? false
    else if (key === 'name' || key === 'nickname') {
      if (!user[key]) throw Error('Missing prior profile value. Cannot guarantee rollback.')
      snapshot[key] = user[key]
    }
  }
  return snapshot
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
function link(s: Spec) {
  if (s.kind === 'enterprise-groups')
    return {
      path: (s.org ? '/organizations/' + s.org : '') + '/groups/' + s.id + '/roles',
      body: { roles: [s.role] },
    }
  const user = '/users/' + encodeURIComponent(s.id)
  const members = '/organizations/' + s.org + '/members'
  if (s.kind === 'user-permissions') return { path: user + '/permissions', body: { permissions: [s.permission] } }
  if (s.kind === 'organization-members') return { path: members, body: { members: [s.id] } }
  return {
    path: (s.kind === 'user-roles' ? user : members + '/' + encodeURIComponent(s.id)) + '/roles',
    body: { roles: [s.role] },
  }
}
const rows = (a: Access, path: string) =>
  listAllPages<Fields>((page) => a.base + path + '?page=' + page + '&per_page=100', a.token)
async function assigned(a: Access, s: Spec) {
  if (s.kind === 'enterprise-groups') {
    const cursors = new Set<string>()
    let next = ''
    do {
      const url = a.base + link(s).path + '?take=50' + (next ? '&from=' + encodeURIComponent(next) : '')
      const page = await getJson<{ roles: { id: string }[]; next?: string }>(url, a.token)
      if (!Array.isArray(page.roles) || page.roles.some((x) => !x.id)) throw Error('Invalid group role response.')
      if (page.roles.some((x) => x.id === s.role)) return true
      if (page.next == null || page.next === '') return false
      if (typeof page.next !== 'string' || cursors.has(page.next) || cursors.size >= 100)
        throw Error('Invalid group role cursor.')
      next = page.next
      cursors.add(next)
    } while (next)
  }
  const all = await rows(a, link(s).path)
  if (s.kind === 'organization-members') return all.some((x) => x.user_id === s.id)
  if (s.kind !== 'user-permissions') return all.some((x) => x.id === s.role)
  const found = all.find(
    (x) =>
      x.resource_server_identifier === s.permission.resource_server_identifier &&
      x.permission_name === s.permission.permission_name,
  )
  if (!found) return false
  const source = (v: { source_type?: string; type?: string }) => String(v?.source_type ?? v?.type ?? '').toLowerCase()
  if (
    !Array.isArray(found.sources) ||
    !found.sources.length ||
    found.sources.some((v) => !['direct', 'role'].includes(source(v)))
  )
    throw Error('Cannot distinguish direct permissions from inherited ones.')
  return found.sources.some((v) => source(v) === 'direct')
}
async function change(a: Access, s: Spec, present: boolean) {
  const { path, body } = link(s)
  if (!present && s.kind === 'organization-members') {
    const roles = await rows(a, path + '/' + encodeURIComponent(s.id) + '/roles')
    if (roles.length) throw Error('Remove organization roles separately before removing this membership.')
  }
  await sendJson(present ? 'POST' : 'DELETE', a.base + path, a.token, body)
}
function message(e: unknown) {
  // Never echo a vendor response that might contain personal data or a generated credential.
  const text = e instanceof Error ? e.message : ''
  const status = text.match(/HTTP (\d{3})/)
  return status
    ? 'Auth0 request failed (HTTP ' + status[1] + '). Check the target and permissions.'
    : /^[A-Z][a-zA-Z ]+[.][a-zA-Z .]*$/.test(text)
      ? text
      : 'Could not verify this Auth0 user operation.'
}
export function userHandlers(kind: Type) {
  async function validate(ctx: PipelineContext) {
    try {
      parse(ctx, kind)
      return { valid: true, errors: [], warnings: [] }
    } catch (e) {
      return {
        valid: false,
        errors: [{ field: 'items[0]', message: (e as Error).message, code: 'INVALID_USER_CHANGE' }],
        warnings: [],
      }
    }
  }
  async function deploy(ctx: DeployContext) {
    try {
      const s = parse(ctx, kind),
        a = await access(ctx)
      const receipt: Receipt = { kind, userId: s.id }
      if (s.create) {
        receipt.marker = randomUUID()
        const user = await sendJson<User>('POST', a.base + '/users', a.token, {
          ...s.patch,
          user_id: s.id.slice(6),
          email: s.email,
          connection: s.connection,
          password: randomBytes(24).toString('base64url') + 'Aa1!',
          blocked: true,
          email_verified: false,
          verify_email: false,
          app_metadata: { veltrix_creation: receipt.marker },
        })
        if (user.user_id !== s.id || !user.blocked)
          throw Error('Unexpected user identity or status. Inspect the new account.')
      } else if (kind === 'users') {
        receipt.before = before(await profile(a, s), s.patch)
        if (!same(receipt.before, s.patch)) await sendJson('PATCH', userPath(a, s), a.token, s.patch)
      } else {
        receipt.link = JSON.stringify(link(s))
        receipt.previous = await assigned(a, s)
        receipt.changed = receipt.previous !== s.present
        if (receipt.changed) await change(a, s, s.present)
      }
      return { success: true, message: 'Applied the reviewed Auth0 user change.', rollbackData: receipt }
    } catch (e) {
      return { success: false, message: message(e) }
    }
  }
  async function driftDetect(ctx: DriftContext) {
    const diffs: DriftDiff[] = []
    try {
      const s = parse(ctx, kind),
        a = await access(ctx)
      if (kind === 'users') {
        const live = await profile(a, s)
        const actual = before(live, s.patch)
        if (
          s.create &&
          (live.email?.toLowerCase() !== s.email.toLowerCase() ||
            !live.identities?.some((x) => x.connection === s.connection))
        )
          diffs.push({ field: 'identity', expected: 'created user', actual: 'changed', severity: 'critical' })
        for (const key of Object.keys(s.patch))
          if (!same(actual[key], s.patch[key]))
            diffs.push({
              field: key,
              expected: key === 'blocked' ? s.patch[key] : 'configured',
              actual: key === 'blocked' ? actual[key] : 'changed',
              severity: 'warning',
            })
      } else {
        const live = await assigned(a, s)
        if (live !== s.present) diffs.push({ field: kind, expected: s.present, actual: live, severity: 'critical' })
      }
      return { hasDrift: !!diffs.length, diffs }
    } catch (e) {
      if (kind === 'users' && e instanceof Error && /^GET .*\/users\/[^/ ]+ → HTTP 404:/.test(e.message))
        return {
          hasDrift: true,
          diffs: [{ field: 'user_id', expected: 'present', actual: 'missing', severity: 'critical' as const }],
        }
      return { hasDrift: false, checked: false, diffs: [] }
    }
  }
  async function healthCheck(ctx: HealthCheckContext) {
    const result = await driftDetect(ctx as DriftContext)
    const healthy = result.checked !== false && !result.hasDrift
    return {
      healthy,
      score: healthy ? 100 : 0,
      checks: [
        {
          name: kind,
          passed: healthy,
          message: healthy ? 'The user change matches Auth0.' : 'Could not verify the expected user state.',
        },
      ],
    }
  }
  async function rollback(ctx: RollbackContext) {
    try {
      const r = ctx.rollbackData as Receipt,
        s = parse(ctx, kind)
      if (!r || r.kind !== kind || r.userId !== s.id) throw Error('Rollback target mismatch.')
      const a = await access(ctx)
      if (s.create) {
        const u = await profile(a, s)
        if (
          !r.marker ||
          u.app_metadata?.veltrix_creation !== r.marker ||
          !u.blocked ||
          u.email_verified ||
          u.logins_count ||
          u.email?.toLowerCase() !== s.email.toLowerCase() ||
          u.identities?.length !== 1 ||
          u.identities[0].connection !== s.connection
        )
          throw Error('Refusing to delete a changed or active account.')
        for (const suffix of ['roles', 'permissions', 'organizations']) {
          const links = await rows(a, '/users/' + encodeURIComponent(s.id) + '/' + suffix)
          if (links.length) throw Error('Remove user assignments before rollback.')
        }
        await deleteResource(userPath(a, s), a.token)
      } else if (kind === 'users') {
        const previous = r.before
        if (!previous || !same(Object.keys(previous).sort(), Object.keys(s.patch).sort()))
          throw Error('Invalid profile snapshot.')
        const current = before(await profile(a, s), s.patch)
        const patch: Fields = {}
        for (const key of Object.keys(s.patch)) {
          if (
            key === 'user_metadata' &&
            !same(Object.keys(previous[key] as Fields), Object.keys(s.patch[key] as Fields))
          )
            throw Error('Metadata key mismatch.')
          if (!same(previous[key], s.patch[key]) && !same(previous[key], current[key])) patch[key] = previous[key]
        }
        if (Object.keys(patch).length) await sendJson('PATCH', userPath(a, s), a.token, patch)
      } else {
        if (
          r.link !== JSON.stringify(link(s)) ||
          typeof r.previous !== 'boolean' ||
          r.changed !== (r.previous !== s.present)
        )
          throw Error('Assignment snapshot mismatch.')
        if (r.changed && (await assigned(a, s)) !== r.previous) await change(a, s, r.previous)
      }
      return { success: true, message: 'Restored the previous Auth0 user state.' }
    } catch (e) {
      return { success: false, message: message(e) }
    }
  }
  return { validate, deploy, rollback, driftDetect, healthCheck }
}
