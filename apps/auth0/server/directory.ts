import { DirectoryError, readAccess, sections, type Section } from './access'
import type { FastifyInstance, FastifyRequest, preHandlerHookHandler } from 'fastify'
import type { AppRouteContext } from '@veltrixsecops/app-sdk'
import { auth0Fetch, bearer, buildApiBase, fetchManagementToken } from '../lib/auth0Api'

type Source = { id: string; name: string; endpoint: string | null; updatedAt: Date }
type DirectoryContext = AppRouteContext & {
  directorySources?: (request: FastifyRequest) => Promise<Source[]>
  canReadDirectorySources?: preHandlerHookHandler
}

const pageSize = 25
const fields = 'user_id,name,nickname,email,email_verified,blocked,created_at,last_login,logins_count'
const text = (v: unknown) => typeof v === 'string' ? v : ''

export function tenantDomain(endpoint: string | null) {
  return endpoint?.trim().match(/^(?:https:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.auth0\.com)\/?$/i)?.[1].toLowerCase()
}

export function directoryParams(page: number, search: string) {
  const params = new URLSearchParams({
    fields, include_fields: 'true', include_totals: 'true', search_engine: 'v3',
    sort: 'created_at:-1', page: String(page), per_page: String(pageSize),
  })
  // Treat the search as a literal, never as a caller-supplied Lucene expression.
  if (search) {
    const literal = JSON.stringify(search)
    params.set('q', ['name', 'email', 'nickname', 'user_id'].map(key => key + ':' + literal).join(' OR '))
  }
  return params
}

export function projectUser(row: Record<string, unknown>) {
  const id = text(row.user_id)
  if (!id) throw new Error('Missing user ID')
  return {
    id, name: text(row.name) || text(row.nickname) || text(row.email) || id,
    email: text(row.email), verified: row.email_verified === true, blocked: row.blocked === true,
    created: text(row.created_at), lastLogin: text(row.last_login),
    logins: typeof row.logins_count === 'number' ? row.logins_count : null,
  }
}

export function registerDirectory(server: FastifyInstance, ctx: DirectoryContext) {
  const { directorySources, canReadDirectorySources } = ctx
  if (!directorySources || !canReadDirectorySources) return
  const preHandler = [ctx.hasPermission('users', 'read'), canReadDirectorySources]
  const tokens = new Map<string, { token: string; expires: number }>()

  server.get('/directory/connections', { preHandler }, async (request, reply) => {
    reply.header('Cache-Control', 'private, no-store')
    const sources = await directorySources(request)
    return { connections: sources.map(({ id, name }) => ({ id, name })) }
  })

  // Share one short-lived token across simultaneous panels for a single tenant and credential.
  const pending = new Map<string, Promise<string>>()
  async function session(request: FastifyRequest, connectionId: string, access = false) {
    const customerId = (request as FastifyRequest & {user?: {customerId?: string}}).user?.customerId
    if (!customerId) throw new DirectoryError(401, 'Sign in to view users.')
    const source = (await directorySources!(request)).find(s => s.id === connectionId)
    if (!source) throw new DirectoryError(404, 'Select a registered Auth0 connection.')
    const domain = tenantDomain(source.endpoint)
    if (!domain) throw new DirectoryError(400, 'Set the Auth0 connection endpoint to its HTTPS tenant domain.')
    const key = JSON.stringify([customerId, connectionId, domain, source.updatedAt, access])
    const cached = tokens.get(key)
    if (cached && cached.expires > Date.now()) return { key, domain, token: cached.token }
    let task = pending.get(key)
    if (!task) {
      task = (async () => {
        const credential = await ctx.resolveConnection(customerId, source.id)
        if (!credential?.username || !credential.apiToken || tenantDomain(credential.endpoint) !== domain)
          throw new DirectoryError(400, 'Check the saved Auth0 client credentials.')
        // The authorization server limits the grant to the client's enabled scopes.
        const result = await fetchManagementToken({
          domain, clientId: credential.username, clientSecret: credential.apiToken,
          scope: access ? 'read:users read:roles read:groups read:organizations read:organization_member_roles read:user_effective_roles read:user_effective_permissions' : 'read:users',
        })
        const scopes = result.scope.split(/\s+/)
        if (result.scope && !scopes.includes('read:users'))
          throw new DirectoryError(403, 'Grant read:users to this Auth0 Management API client and sync again.')
        const expires = Date.now() + Math.min(300, result.expiresIn - 60) * 1000
        for (const [id, entry] of tokens) if (entry.expires <= Date.now()) tokens.delete(id)
        if (scopes.every(s => s.startsWith('read:')) && tokens.size < 128 && expires > Date.now())
          tokens.set(key, { token: result.accessToken, expires })
        return result.accessToken
      })().finally(() => pending.delete(key))
      pending.set(key, task)
    }
    return { key, domain, token: await task }
  }

  for (const kind of Object.keys(sections) as Section[]) {
    const guards = [...preHandler, ctx.hasPermission(sections[kind], 'read')]
    if (kind === 'memberRoles') guards.push(ctx.hasPermission('organization-members', 'read'))
    server.post<{Body: { connectionId: string; userId: string; orgId?: string; apiIdentifier?: string }}>('/directory/access/' + kind, {
      preHandler: guards,
      schema: { body: {
        type: 'object', additionalProperties: false,
        required: kind === 'memberRoles' ? ['connectionId', 'userId', 'orgId'] : ['connectionId', 'userId'],
        properties: {
          connectionId: { type: 'string', minLength: 1, maxLength: 128 },
          userId: { type: 'string', minLength: 1, maxLength: 256 },
          apiIdentifier: { type: 'string', minLength: 1, maxLength: 600 },
          orgId: { type: 'string', pattern: '^org_[a-zA-Z0-9_-]+$', maxLength: 50 },
        },
      } },
    }, async (request, reply) => {
      reply.header('Cache-Control', 'private, no-store')
      const { connectionId, userId, orgId } = request.body
      try {
        const { domain, token } = await session(request, connectionId, true)
        const data = await readAccess(kind, userId, orgId, domain, token, undefined, request.body.apiIdentifier)
        return { ...data, syncedAt: new Date().toISOString() }
      } catch (e) {
        if (e instanceof DirectoryError) return reply.code(e.status).send({ error: e.message })
        return reply.code(502).send({ error: 'Access unavailable. Check the Auth0 connection and its read permissions.' })
      }
    })
  }

  // POST keeps names and email addresses out of access-log URLs. Vendor access is read-only.
  server.post<{Body: { connectionId: string; page: number; search: string }}>('/directory/users', {
    preHandler, schema: { body: {
      type: 'object', required: ['connectionId', 'page', 'search'], additionalProperties: false,
      properties: {
        connectionId: { type: 'string', minLength: 1, maxLength: 128 },
        page: { type: 'integer', minimum: 0, maximum: 39 },
        search: { type: 'string', maxLength: 128 },
      },
    } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'private, no-store')
    const { connectionId, page, search } = request.body
    try {
      const { domain, key, token } = await session(request, connectionId)
      const result = await auth0Fetch(buildApiBase(domain) + '/users?' + directoryParams(page, search.trim()), { headers: bearer(token) })
      if (!result.ok) {
        tokens.delete(key)
        if (result.status === 403) return reply.code(403).send({ error: 'Grant read:users and sync again.' })
        if (result.status === 429) return reply.code(429).send({ error: 'Auth0 rate limit reached. Try again shortly.' })
        throw new Error('Directory unavailable')
      }
      const data = JSON.parse(result.body)
      if (!Array.isArray(data.users) || !Number.isSafeInteger(data.total) || data.total < 0)
        throw new Error('Unexpected directory response')
      return { users: data.users.map(projectUser), total: data.total, pageSize, syncedAt: new Date().toISOString() }
    } catch (e) {
      if (e instanceof DirectoryError) return reply.code(e.status).send({ error: e.message })
      return reply.code(502).send({ error: 'Could not sync users. Check your Auth0 connection and read:users permission.' })
    }
  })
}
