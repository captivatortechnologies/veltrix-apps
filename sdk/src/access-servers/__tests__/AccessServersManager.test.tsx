import * as React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InventoryItem } from '../../client'
import type { ConfirmationOptions } from '../../ui'
import type { AccessServersManagerProps } from '../types'

const api = vi.hoisted(() => ({
  listInventory: vi.fn(),
  addInventoryItem: vi.fn(),
  updateInventoryItem: vi.fn(),
  removeInventoryItem: vi.fn(),
  listCredentials: vi.fn(),
  listConnectivityProviders: vi.fn(),
  listEnvironments: vi.fn(),
  resolveTool: vi.fn(),
  authFetch: vi.fn(),
}))

vi.mock('../../client', async () => ({
  ...(await vi.importActual<typeof import('../../client')>('../../client')),
  ...api,
}))

import { HOST_RUNTIME_GLOBAL } from '../../client'
import { AccessServersManager } from '../AccessServersManager'

const ENTERPRISE: AccessServersManagerProps = {
  appId: 'splunk-enterprise',
  appName: 'Splunk Enterprise',
  productName: 'Splunk',
  serverTypes: [
    { value: 'indexer', label: 'Indexer' },
    { value: 'search-head', label: 'Search Head' },
  ],
  defaultType: 'indexer',
  defaultPort: '8089',
  hostnamePlaceholder: 'e.g. idx1.splunk.internal',
  webUi: { label: 'Splunk Web (UI)', defaultPort: '8000', scheme: 'http' },
  installHome: { default: '/opt/splunk', label: 'Splunk home' },
}

const CLOUD: AccessServersManagerProps = {
  appId: 'splunk-cloud',
  appName: 'Splunk Cloud Platform',
  productName: 'Splunk',
  serverTypes: [
    { value: 'search-head', label: 'Search Head (stack)' },
    { value: 'hec-endpoint', label: 'HEC Endpoint' },
  ],
  defaultPort: '443',
  hostnamePlaceholder: 'e.g. myorg.splunkcloud.com',
  webUi: { label: 'Splunk Web (UI)', defaultPort: '8000', scheme: 'http' },
}

const IDX1: InventoryItem = {
  id: 's1',
  hostname: 'idx1.splunk.internal',
  port: '8089',
  webPort: '8000',
  sshUser: 'splunk',
  splunkHome: '/opt/splunk',
  type: ['indexer'],
  domains: [],
  ipRanges: [],
  tags: [{ id: 'env1', name: 'Production' }],
  credentialId: 'c1',
  connectivityProviderId: 'p1',
}
const SH1: InventoryItem = { ...IDX1, id: 's2', hostname: 'sh1.splunk.internal', type: ['search-head'] }
const FIREWALL: InventoryItem = { ...IDX1, id: 's3', hostname: 'fw1.corp.internal', type: ['firewall'] }

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const confirm = vi.fn<(options: ConfirmationOptions) => Promise<boolean>>()

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset())
  confirm.mockReset()
  api.listInventory.mockResolvedValue([IDX1, SH1, FIREWALL])
  api.listCredentials.mockResolvedValue([{ id: 'c1', name: 'Prod admin' }])
  api.listConnectivityProviders.mockResolvedValue([{ id: 'p1', name: 'Veltrix ZTNA', providerType: 'veltrix_managed' }])
  api.listEnvironments.mockResolvedValue([{ id: 'env1', name: 'Production' }])
  api.resolveTool.mockResolvedValue({ id: 'tool1', name: 'Splunk' })
  api.authFetch.mockImplementation(async () => json([]))
  ;(globalThis as Record<string, unknown>)[HOST_RUNTIME_GLOBAL] = {
    ui: { useConfirmDialog: () => ({ confirm }) },
  }
})

afterEach(() => {
  vi.useRealTimers()
  delete (globalThis as Record<string, unknown>)[HOST_RUNTIME_GLOBAL]
})

async function renderLoaded(props: AccessServersManagerProps) {
  render(<AccessServersManager {...props} />)
  await screen.findByRole('button', { name: `Edit ${props.appId === 'splunk-cloud' ? SH1.hostname : IDX1.hostname}` })
}

async function openAddDialog() {
  fireEvent.click(screen.getByRole('button', { name: 'Add access server' }))
  return within(await screen.findByRole('dialog', { name: 'Add access server' }))
}

async function saveNewServer(dialog: ReturnType<typeof within>) {
  fireEvent.change(dialog.getByLabelText('Hostname'), { target: { value: ' new.host.internal ' } })
  fireEvent.change(dialog.getByLabelText('Environment'), { target: { value: 'env1' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Add access server' }))
  await waitFor(() => expect(api.addInventoryItem).toHaveBeenCalledTimes(1))
  return api.addInventoryItem.mock.calls[0][0] as Record<string, unknown>
}

describe('AccessServersManager', () => {
  it('lists only servers of the app’s types and names every row button after its server', async () => {
    await renderLoaded(ENTERPRISE)

    for (const hostname of [IDX1.hostname, SH1.hostname]) {
      for (const action of ['View details for', 'View', 'Edit', 'Remove']) {
        expect(screen.getByRole('button', { name: `${action} ${hostname}` })).toBeInTheDocument()
      }
    }
    expect(screen.queryByText(FIREWALL.hostname)).not.toBeInTheDocument()
  })

  it('with an install home: pre-fills it, the default port and the default type, and saves them', async () => {
    api.addInventoryItem.mockResolvedValue({ ...IDX1, id: 'new' })
    await renderLoaded(ENTERPRISE)
    const dialog = await openAddDialog()

    expect(dialog.getByLabelText('Splunk home')).toHaveValue('/opt/splunk')
    expect(dialog.getByLabelText('Management port')).toHaveValue('8089')
    expect(dialog.getByLabelText('Web UI port')).toHaveValue('8000')
    expect(dialog.getByLabelText('Hostname')).toHaveAttribute('placeholder', 'e.g. idx1.splunk.internal')
    const type = dialog.getByLabelText('Type') as HTMLSelectElement
    expect(Array.from(type.selectedOptions, (option) => option.value)).toEqual(['indexer'])

    const saved = await saveNewServer(dialog)
    expect(saved).toMatchObject({
      hostname: 'new.host.internal',
      port: '8089',
      webPort: '8000',
      sshUser: 'root',
      splunkHome: '/opt/splunk',
      type: ['indexer'],
      tagIds: ['env1'],
      toolId: 'tool1',
    })
    expect(api.resolveTool).toHaveBeenCalledWith('Splunk Enterprise')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.listInventory).toHaveBeenCalledTimes(2)
  })

  it('without an install home: has no such field, never sends one, and falls back to the first type', async () => {
    api.addInventoryItem.mockResolvedValue({ ...SH1, id: 'new' })
    await renderLoaded(CLOUD)
    const dialog = await openAddDialog()

    expect(dialog.queryByLabelText('Splunk home')).not.toBeInTheDocument()
    expect(dialog.queryByLabelText('Install directory')).not.toBeInTheDocument()
    expect(dialog.getByLabelText('Management port')).toHaveValue('443')

    const saved = await saveNewServer(dialog)
    expect(saved).toMatchObject({ port: '443', type: ['search-head'], toolId: 'tool1' })
    expect(saved).not.toHaveProperty('splunkHome')
  })

  it('uses the default port when the field is cleared', async () => {
    api.addInventoryItem.mockResolvedValue({ ...SH1, id: 'new' })
    await renderLoaded(CLOUD)
    const dialog = await openAddDialog()
    fireEvent.change(dialog.getByLabelText('Management port'), { target: { value: '  ' } })

    expect(await saveNewServer(dialog)).toMatchObject({ port: '443' })
  })

  it('explains that an environment is needed when the organization has none', async () => {
    api.listEnvironments.mockResolvedValue([])
    await renderLoaded(ENTERPRISE)
    const dialog = await openAddDialog()

    expect(dialog.getByText('Create an environment first')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Add access server' })).toBeDisabled()
  })

  it('shows the install home in the detail view only when the app has one', async () => {
    await renderLoaded(ENTERPRISE)
    fireEvent.click(screen.getByRole('button', { name: `View ${IDX1.hostname}` }))
    const details = within(await screen.findByRole('dialog'))
    expect(details.getByText('Splunk home')).toBeInTheDocument()
    expect(details.getByText('http://idx1.splunk.internal:8000')).toBeInTheDocument()
    expect(details.getByText('https://idx1.splunk.internal:8089')).toBeInTheDocument()
  })

  it('leaves the install home out of the detail view of an app without one', async () => {
    await renderLoaded(CLOUD)
    fireEvent.click(screen.getByRole('button', { name: `View ${SH1.hostname}` }))
    const details = within(await screen.findByRole('dialog'))
    expect(details.getByText('Management port')).toBeInTheDocument()
    expect(details.queryByText('Splunk home')).not.toBeInTheDocument()
  })

  it('asks before removing, naming the server and the consequence, and does nothing on cancel', async () => {
    confirm.mockResolvedValue(false)
    await renderLoaded(ENTERPRISE)
    fireEvent.click(screen.getByRole('button', { name: `Remove ${IDX1.hostname}` }))

    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
    const options = confirm.mock.calls[0][0]
    expect(options.variant).toBe('danger')
    expect(options.message).toContain(IDX1.hostname)
    expect(options.message).toMatch(/no longer deploy.*cannot be undone/i)
    expect(api.removeInventoryItem).not.toHaveBeenCalled()
    expect(api.listInventory).toHaveBeenCalledTimes(1)
  })

  it('removes the server once confirmed and reloads the list', async () => {
    confirm.mockResolvedValue(true)
    api.removeInventoryItem.mockResolvedValue(undefined)
    await renderLoaded(ENTERPRISE)
    api.listInventory.mockResolvedValue([SH1])
    fireEvent.click(screen.getByRole('button', { name: `Remove ${IDX1.hostname}` }))

    await waitFor(() => expect(api.removeInventoryItem).toHaveBeenCalledWith('s1'))
    await waitFor(() => expect(screen.queryByText(IDX1.hostname)).not.toBeInTheDocument())
    expect(screen.getByText(SH1.hostname)).toBeInTheDocument()
  })

  it('keeps the table when a removal fails and says which server could not be removed', async () => {
    confirm.mockResolvedValue(true)
    api.removeInventoryItem.mockRejectedValue(new Error('Component is referenced by a deployment'))
    await renderLoaded(ENTERPRISE)
    fireEvent.click(screen.getByRole('button', { name: `Remove ${IDX1.hostname}` }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`Could not remove "${IDX1.hostname}": Component is referenced by a deployment`)
    expect(screen.getByRole('button', { name: `Edit ${IDX1.hostname}` })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Edit ${SH1.hostname}` })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Remove ${IDX1.hostname}` })).toBeEnabled()
    expect(api.listInventory).toHaveBeenCalledTimes(1)
  })

  it('reports a failed first load instead of an empty table, and recovers on retry', async () => {
    api.listInventory.mockRejectedValueOnce(new Error('Gateway timeout'))
    render(<AccessServersManager {...ENTERPRISE} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Gateway timeout')
    expect(screen.queryByText('No access servers yet')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: `Edit ${IDX1.hostname}` })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  describe('live ZTNA status', () => {
    const devicesCalls = () => api.authFetch.mock.calls.filter(([url]) => url === '/api/ztna/devices').length
    const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

    it('shows a dot per managed server and keeps polling while the platform answers', async () => {
      vi.useFakeTimers()
      api.authFetch.mockImplementation(async () => json([{ id: 'd1', name: 'idx1-splunk-internal', hostname: 'idx1', addresses: ['100.64.0.1'], online: true }]))
      render(<AccessServersManager {...ENTERPRISE} />)
      await advance(0)

      expect(screen.getByRole('img', { name: 'Online' })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Offline' })).toBeInTheDocument()
      expect(devicesCalls()).toBe(1)
      await advance(60_000)
      expect(devicesCalls()).toBe(3)
    })

    it('stops polling after a 503, says why, and resumes when Refresh is pressed', async () => {
      vi.useFakeTimers()
      api.authFetch.mockImplementation(async () => json({ error: 'ZTNA is not configured. Contact your Veltrix administrator.' }, 503))
      render(<AccessServersManager {...ENTERPRISE} />)
      await advance(0)
      expect(devicesCalls()).toBe(1)

      await advance(120_000)
      expect(devicesCalls()).toBe(1)
      expect(screen.getByRole('alert')).toHaveTextContent('ZTNA is not configured')
      expect(screen.queryByRole('img', { name: 'Checking…' })).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: `View ${IDX1.hostname}` }))
      await advance(0)
      expect(devicesCalls()).toBe(1)
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
        "Couldn't check connectivity status: ZTNA is not configured",
      )
      fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' })[0])

      api.authFetch.mockImplementation(async () => json([]))
      fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
      await advance(0)
      expect(devicesCalls()).toBe(2)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await advance(30_000)
      expect(devicesCalls()).toBe(3)
    })

    it('keeps polling through a failure that is not a 503', async () => {
      vi.useFakeTimers()
      api.authFetch.mockImplementation(async () => json({ error: 'Bad gateway' }, 502))
      render(<AccessServersManager {...ENTERPRISE} />)
      await advance(0)
      await advance(60_000)
      expect(devicesCalls()).toBe(3)
      expect(screen.getAllByRole('img', { name: 'Checking…' })).toHaveLength(2)
    })
  })
})
