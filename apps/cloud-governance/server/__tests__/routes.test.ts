import { test } from 'node:test'
import assert from 'node:assert/strict'
import register from '../index'

const CUSTOMER = '00000000-0000-4000-8000-000000000001'

interface Route {
  preHandler: Array<(request: unknown, reply: unknown) => Promise<void>>
  handler: (request: unknown, reply: Reply) => Promise<unknown>
}

interface Reply {
  statusCode: number
  payload: any
  status(code: number): Reply
  send(data: unknown): Reply
}

const reply = (): Reply => ({
  statusCode: 200,
  payload: undefined,
  status(code) { this.statusCode = code; return this },
  send(data) { this.payload = data; return this },
})

async function setup(rowsFor: (sql: string) => unknown[]) {
  const routes = new Map<string, Route>()
  const checked: string[] = []
  const queries: Array<{ sql: string; params: unknown[] }> = []
  const collect = (method: string) => (path: string, options: Route) => routes.set(`${method} ${path}`, options)
  const ctx = {
    hasPermission: (resource: string, action: string) => async () => { checked.push(`${resource}:${action}`) },
    db: { $queryRawUnsafe: async (sql: string, ...params: unknown[]) => { queries.push({ sql, params }); return rowsFor(sql) } },
  }
  await register({ get: collect('GET'), post: collect('POST') } as never, ctx as never)
  return { routes, checked, queries }
}

test('GET /runs/summary returns database totals for the tenant, gated on runs:read', async () => {
  const { routes, checked, queries } = await setup((sql) =>
    sql.includes('count(*)') ? [{ total: 1234 }]
      : sql.includes('sum(') ? [{ total: 5678 }]
        : [{ id: 'r1', policy_id: 'p1', customer_id: CUSTOMER, counts: {} }])
  const route = routes.get('GET /runs/summary')
  assert.ok(route, 'summary route is registered')
  await route.preHandler[0]({}, reply())
  assert.deepEqual(checked.slice(-1), ['runs:read'])

  const before = Date.now()
  const response = reply()
  await route.handler({ user: { customerId: CUSTOMER } }, response)
  assert.equal(response.payload.recentRuns, 1234)
  assert.equal(response.payload.matchedInLatestPreviews, 5678)
  assert.equal(response.payload.latestByPolicy[0].policyId, 'p1')
  assert.equal(queries.length, 3)
  for (const query of queries) {
    assert.equal(query.params[0], CUSTOMER)
    assert.doesNotMatch(query.sql, /LIMIT/i)
  }
  const windowMs = before - new Date(response.payload.since).getTime()
  assert.ok(Math.abs(windowMs - 7 * 24 * 60 * 60 * 1000) < 5000, 'counts the last seven days')
})

test('GET /runs/summary refuses a request with no tenant', async () => {
  const { routes, queries } = await setup(() => [])
  const response = reply()
  await routes.get('GET /runs/summary')!.handler({}, response)
  assert.equal(response.statusCode, 401)
  assert.equal(queries.length, 0)
})

test('starting and cancelling a run both require runs:write', async () => {
  const { routes, checked } = await setup(() => [])
  for (const path of ['POST /policies/:id/runs', 'POST /runs/:id/cancel']) {
    await routes.get(path)!.preHandler[0]({}, reply())
    assert.equal(checked.pop(), 'runs:write', path)
  }
})
