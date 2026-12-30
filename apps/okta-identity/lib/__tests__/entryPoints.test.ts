import register from '../../server'
import install from '../../hooks/onInstall'
import uninstall from '../../hooks/onUninstall'
import { withFetch } from './fakeOkta'

describe('Okta app entry points', () => {
  it('registers tenant-scoped metadata and settings with policy read guards', async () => {
    const routes = new Map<string, { preHandler: unknown; handler: (req: unknown, res: unknown) => Promise<void> }>()
    const server = { get: (url: string, route: any) => routes.set(url, route) }
    const searches: unknown[] = []
    const ctx = {
      appId: 'okta-identity',
      manifest: { name: 'Okta', version: 'test', pipeline: { configurationTypes: [
        { id: 'groups', name: 'Groups', description: 'Group settings', targets: { componentTypes: ['okta-org'] } },
      ] } },
      db: { appInstallation: { findFirst: async (data: unknown) => {
        searches.push(data)
        return { settings: { request_timeout_seconds: 15 } }
      } } },
      hasPermission: (resource: string, action: string) => [resource, action],
    }
    await register(server as any, ctx as any)
    const payloads: unknown[] = []
    const reply = { status: (code: number) => { payloads.push(code); return reply }, send: (v: unknown) => { payloads.push(v) } }
    for (const path of ['/meta', '/settings']) {
      const route = routes.get(path)!
      expect(route.preHandler).toEqual([['policies', 'read']])
      await route.handler({}, reply)
      expect(payloads.shift()).toBe(401)
      expect(payloads.shift()).toEqual({ error: 'Authentication required' })
    }
    expect(searches).toHaveLength(0)
    const request = { user: { customerId: 'local-test' } }
    await routes.get('/meta')!.handler(request, reply)
    await routes.get('/settings')!.handler(request, reply)
    expect(searches).toEqual([{ where: { app: { appId: 'okta-identity' }, customerId: 'local-test', enabled: true } }])
    expect(payloads).toEqual([
      { appId: 'okta-identity', name: 'Okta', version: 'test', configurationTypes: [
        { id: 'groups', name: 'Groups', description: 'Group settings', componentTypes: ['okta-org'] },
      ] },
      { settings: { request_timeout_seconds: 15 } },
    ])
  })
  it('runs both hooks without calling the vendor', async () => {
    await withFetch([], async calls => {
      const context = { appId: 'okta-identity' } as Parameters<typeof install>[0]
      await install(context)
      await uninstall(context)
      expect(calls).toHaveLength(0)
    })
  })
})
