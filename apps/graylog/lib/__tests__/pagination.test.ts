import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getJson } from '../graylogApi'

test('Graylog reads every page and rejects malformed or partial responses', async (t) => {
  const server = createServer((req, res) => {
    const url = new URL(req.url!, 'http://localhost')
    const page = Number(url.searchParams.get('page'))
    const id = String(page)
    const pagination = { total: 2, count: 1, page }
    const send = (value: object) => res.end(JSON.stringify(value))
    switch (url.pathname) {
      case '/api/streams/paginated':
        return send({ elements: [{ id }], pagination })
      case '/api/system/grok/paginated':
        return send({ patterns: [{ id }], ...pagination })
      case '/api/events/definitions/paginated':
        return send({ elements: [{ id: 'repeated' }], pagination })
      case '/api/events/notifications/paginated':
        if (page === 1) return send({ elements: [{ id }], pagination })
        res.statusCode = 403
        return send({})
      default:
        res.statusCode = 404
        return send({})
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const read = (path: string) => getJson('http://127.0.0.1:' + address.port + '/api/' + path, {})
  const rows = [{ id: '1' }, { id: '2' }]
  assert.deepEqual(await read('streams'), { streams: rows })
  assert.deepEqual(await read('system/grok'), { patterns: rows })
  await assert.rejects(read('events/definitions'), /duplicate/)
  await assert.rejects(read('events/notifications'), /403/)
})
