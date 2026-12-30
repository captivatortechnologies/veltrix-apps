import * as React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppPermissionsApi, CredentialSummary, PermissionEntry } from '../../client'
import { AppContext, type AppContextValue } from '../../hooks'

const api = vi.hoisted(() => ({
  resolveTool: vi.fn(),
  listCredentials: vi.fn(),
  listEnvironments: vi.fn(),
  fetchAppOnboardings: vi.fn(),
  removeCredential: vi.fn(),
  testConnection: vi.fn(),
}))

vi.mock('../../client', async () => {
  const actual = await vi.importActual<typeof import('../../client')>('../../client')
  return { ...actual, ...api }
})

import { ConnectionsManager } from '../index'

const RUNTIME_GLOBAL = '__VELTRIX_APP_RUNTIME__'
const confirm = vi.fn()

function connection(id: string, name: string): CredentialSummary {
  return {
    id,
    name,
    username: 'svc_veltrix',
    type: 'TOKEN',
    endpoint: `https://${name}.example.com`,
    environmentType: null,
    toolId: 'tool-1',
    hasSecret: true,
    tags: [{ id: 'env-1', name: 'Production' }],
  }
}

const PROD = connection('c1', 'prod-eu')
const STAGING = connection('c2', 'staging')

type Grant = [resource: string, action: string]

/** A permission API that grants exactly the given platform-scoped pairs. */
function permissionsGranting(grants: Grant[]): AppPermissionsApi {
  const entries: PermissionEntry[] = grants.map(([resource, action]) => ({ resource, action, appId: null }))
  return {
    has: vi.fn((resource: string, action: string, opts?: { appId?: string | null }) =>
      entries.some((e) => e.resource === resource && e.action === action && opts?.appId === null),
    ),
    list: () => entries,
  }
}

function appContext(permissions: AppPermissionsApi | undefined): AppContextValue {
  return {
    appId: 'okta',
    customerId: 'cust-1',
    user: null,
    customer: null,
    getComponents: async () => [],
    getCredentials: async () => [],
    getTags: async () => [],
    settings: {},
    permissions: permissions as AppPermissionsApi,
  }
}

async function renderManager(context?: AppContextValue) {
  const manager = <ConnectionsManager appName="Okta" appId="okta" />
  render(context ? <AppContext.Provider value={context}>{manager}</AppContext.Provider> : manager)
  await screen.findByText('prod-eu')
}

const READ_ONLY: Grant[] = [
  ['credential', 'read'],
  ['apps', 'read'],
]

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset())
  confirm.mockReset().mockResolvedValue(true)
  api.resolveTool.mockResolvedValue({ id: 'tool-1', name: 'Okta' })
  api.listCredentials.mockResolvedValue([PROD, STAGING])
  api.listEnvironments.mockResolvedValue([{ id: 'env-1', name: 'Production', environmentTypes: [] }])
  api.fetchAppOnboardings.mockResolvedValue([])
  ;(globalThis as Record<string, unknown>)[RUNTIME_GLOBAL] = { ui: { useConfirmDialog: () => ({ confirm }) } }
})

afterEach(() => {
  delete (globalThis as Record<string, unknown>)[RUNTIME_GLOBAL]
})

describe('ConnectionsManager — removing a connection', () => {
  it('isolates incomplete connections and toggles back to the complete list', async () => {
    api.listCredentials.mockResolvedValue([PROD, { ...STAGING, hasSecret: false }])
    await renderManager()
    fireEvent.click(screen.getByRole('button', { name: 'Needs setup (1)' }))
    await waitFor(() => expect(screen.queryByText('prod-eu')).toBeNull())
    expect(screen.getByText('staging')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Needs setup (1)' }))
    expect(await screen.findByText('prod-eu')).toBeTruthy()
  })

  it('keeps the table and reports a failed removal in place, naming the connection', async () => {
    api.removeCredential.mockRejectedValue(new Error("Access denied: You don't have permission to write credential"))
    await renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'Remove prod-eu' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('prod-eu')
    expect(alert.textContent).toContain("Access denied: You don't have permission to write credential")
    expect(screen.queryByText(/Failed to load connections/)).toBeNull()
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('prod-eu')).toBeTruthy()
    expect(screen.getByText('staging')).toBeTruthy()
    expect(api.listCredentials).toHaveBeenCalledTimes(1)
  })

  it('clears the failure once a later removal succeeds', async () => {
    api.removeCredential.mockRejectedValueOnce(new Error('boom'))
    await renderManager()
    fireEvent.click(screen.getByRole('button', { name: 'Remove prod-eu' }))
    await screen.findByRole('alert')

    api.removeCredential.mockResolvedValueOnce(undefined)
    api.listCredentials.mockResolvedValue([PROD])
    fireEvent.click(screen.getByRole('button', { name: 'Remove staging' }))

    await waitFor(() => expect(screen.queryByText('staging')).toBeNull())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('prod-eu')).toBeTruthy()
  })

  it('does nothing when the confirmation is declined', async () => {
    confirm.mockResolvedValue(false)
    await renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'Remove prod-eu' }))

    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(api.removeCredential).not.toHaveBeenCalled()
  })
})

describe('ConnectionsManager — row controls', () => {
  it('names every row button after its connection while the visible text stays short', async () => {
    await renderManager()

    for (const name of ['prod-eu', 'staging']) {
      for (const action of ['Test', 'Edit', 'Remove']) {
        const button = screen.getByRole('button', { name: `${action} ${name}` })
        expect(button.textContent).toBe(action)
      }
    }
  })

  it('opens the edit dialog for the row whose Edit was pressed', async () => {
    await renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'Edit staging' }))

    expect(screen.getByRole('dialog', { name: 'Edit connection "staging"' })).toBeTruthy()
  })
})

describe('ConnectionsManager — connection test result', () => {
  const longMessage = `Authentication failed: ${'the token was rejected by the identity provider; '.repeat(12)}end of message`

  it('shows the whole message and its details in a status region for that row', async () => {
    api.testConnection.mockResolvedValue({
      ok: false,
      message: longMessage,
      details: ['HTTP 401 from /api/v1/users', 'Token expired 2026-11-30'],
      latencyMs: 812,
    })
    await renderManager()

    fireEvent.click(screen.getByRole('button', { name: 'Test prod-eu' }))

    const message = await screen.findByText(/end of message$/)
    expect(message.textContent).toBe(longMessage)
    expect(screen.getByText('812 ms')).toBeTruthy()
    expect(message.style.textOverflow).toBe('')
    expect(message.style.whiteSpace).not.toBe('nowrap')

    const status = message.closest('[role="status"]') as HTMLElement
    expect(status).toBeTruthy()
    expect(status.textContent).toContain('Test result for prod-eu')
    expect(within(status).getByText('Failed')).toBeTruthy()
    expect(within(status).getByText('HTTP 401 from /api/v1/users')).toBeTruthy()
    expect(within(status).getByText('Token expired 2026-11-30')).toBeTruthy()
    expect(status.querySelector('[title]')).toBeNull()
    expect(api.testConnection).toHaveBeenCalledWith('okta', 'c1')
  })

  it('mounts each row status region before any test has run, so a result is announced', async () => {
    await renderManager()

    const row = screen.getByText('prod-eu').closest('tr') as HTMLElement
    const status = within(row).getByRole('status')
    expect(status.textContent).toBe('')

    api.testConnection.mockResolvedValue({ ok: true, message: 'Connected as svc_veltrix' })
    fireEvent.click(screen.getByRole('button', { name: 'Test prod-eu' }))

    await within(row).findByText('Connected as svc_veltrix')
    expect(within(row).getByRole('status')).toBe(status)
    expect(within(status).getByText('Passed')).toBeTruthy()
  })
})

describe('ConnectionsManager — OAuth availability', () => {
  const reason = /OAuth integration isn't available for this app/

  it('states why OAuth is unavailable as visible text instead of a tooltip on a dead button', async () => {
    await renderManager()

    expect(screen.getByText(reason)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Integrate via OAuth/ })).toBeNull()
    expect(document.querySelector('[title*="OAuth"]')).toBeNull()
  })

  it('offers a connect button per provider, and no unavailability note, when the app declares onboarding', async () => {
    api.fetchAppOnboardings.mockResolvedValue([{ provider: 'entra', label: 'Connect Microsoft Entra' }])
    await renderManager()

    expect(await screen.findByRole('button', { name: 'Connect Microsoft Entra' })).toBeTruthy()
    expect(screen.queryByText(reason)).toBeNull()
  })
})

describe('ConnectionsManager — permission gating', () => {
  const READ_ONLY_REASON = 'You have read-only access to connections.'

  function expectEveryWriteControl() {
    for (const action of ['Test', 'Edit', 'Remove']) {
      expect(screen.getByRole('button', { name: `${action} prod-eu` })).toBeTruthy()
    }
    expect((screen.getByRole('button', { name: 'Add connection' }) as HTMLButtonElement).disabled).toBe(false)
    expect(screen.queryByText(READ_ONLY_REASON)).toBeNull()
  }

  it('offers every write control to a user holding credential:write and apps:write', async () => {
    const permissions = permissionsGranting([...READ_ONLY, ['credential', 'write'], ['apps', 'write']])
    await renderManager(appContext(permissions))

    expectEveryWriteControl()
    expect(permissions.has).toHaveBeenCalledWith('credential', 'write', { appId: null })
    expect(permissions.has).toHaveBeenCalledWith('apps', 'write', { appId: null })
  })

  it('hides row write controls from a read-only user and disables Add with a visible reason', async () => {
    await renderManager(appContext(permissionsGranting(READ_ONLY)))

    expect(screen.queryByRole('button', { name: /^(Test|Edit|Remove) / })).toBeNull()
    expect(screen.getByText('staging')).toBeTruthy()

    const add = screen.getByRole('button', { name: 'Add connection' }) as HTMLButtonElement
    expect(add.disabled).toBe(true)
    expect(screen.getByText(READ_ONLY_REASON)).toBeTruthy()
    expect(add).toHaveAccessibleDescription(READ_ONLY_REASON)
  })

  it('disables a provider connect button for a read-only user, with the same reason', async () => {
    api.fetchAppOnboardings.mockResolvedValue([{ provider: 'entra', label: 'Connect Microsoft Entra' }])
    await renderManager(appContext(permissionsGranting(READ_ONLY)))

    const connect = (await screen.findByRole('button', { name: 'Connect Microsoft Entra' })) as HTMLButtonElement
    expect(connect.disabled).toBe(true)
    expect(connect).toHaveAccessibleDescription(READ_ONLY_REASON)
  })

  it('gates Test on apps:write separately from credential:write', async () => {
    await renderManager(appContext(permissionsGranting([...READ_ONLY, ['credential', 'write']])))

    expect(screen.getByRole('button', { name: 'Edit prod-eu' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove prod-eu' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Test prod-eu' })).toBeNull()
    expect((screen.getByRole('button', { name: 'Add connection' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('offers Test but not Edit or Remove to a user with apps:write only', async () => {
    await renderManager(appContext(permissionsGranting([...READ_ONLY, ['apps', 'write']])))

    expect(screen.getByRole('button', { name: 'Test prod-eu' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^(Edit|Remove) / })).toBeNull()
    expect((screen.getByRole('button', { name: 'Add connection' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('treats a missing app context as permitted', async () => {
    await renderManager()

    expectEveryWriteControl()
  })

  it('treats a host without a permissions API as permitted', async () => {
    await renderManager(appContext(undefined))

    expectEveryWriteControl()
  })

  it('treats a permissions API that throws as permitted', async () => {
    await renderManager(
      appContext({
        has: () => {
          throw new Error('store unavailable')
        },
        list: () => [],
      }),
    )

    expectEveryWriteControl()
  })

  it('treats a permissions API with no resolved grants as unknown, hence permitted', async () => {
    await renderManager(appContext(permissionsGranting([])))

    expectEveryWriteControl()
  })
})
