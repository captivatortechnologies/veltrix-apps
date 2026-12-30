import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureConnectionComponent } from '../deployTarget'
import { listInventory, updateInventoryItem, addInventoryItem } from '../../client'

vi.mock('../../client', () => ({
  listInventory: vi.fn(),
  updateInventoryItem: vi.fn(),
  addInventoryItem: vi.fn(),
}))

const params = {
  credentialId: 'new',
  componentType: 'okta-org',
  endpoint: 'https://example.okta.com',
  environmentId: 'test',
  preserveExisting: true,
}

describe('Deployment targets after OAuth consent', () => {
  beforeEach(() => vi.clearAllMocks())
  it('preserves another credential in the same environment', async () => {
    vi.mocked(listInventory).mockResolvedValue([
      {
        id: 'target',
        hostname: 'example.okta.com',
        type: ['okta-org'],
        credentialId: 'original',
        tags: [{ id: 'test', name: 'Test' }],
      },
    ])
    await expect(ensureConnectionComponent(params)).rejects.toThrow('left unchanged')
    expect(updateInventoryItem).not.toHaveBeenCalled()
    expect(addInventoryItem).not.toHaveBeenCalled()
  })
  it('can still register a new target in an empty environment', async () => {
    vi.mocked(listInventory).mockResolvedValue([])
    await ensureConnectionComponent(params)
    expect(addInventoryItem).toHaveBeenCalledWith(expect.objectContaining({ credentialId: 'new' }))
  })
})
