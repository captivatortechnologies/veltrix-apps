import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mountPages, type ApiCall } from './harness'

const policy = (id: string, name: string, compiledYaml: string | null) => ({
  id, name, compiledYaml, customerId: 'c', canvasId: null, model: { resource: 'ec2' }, actionClass: 'reversible', enforcement: 'auto',
  version: 1, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', accounts: [],
})

const run = (overrides: Record<string, unknown> = {}) => ({
  id: 'run-1', customerId: 'c', policyId: 'p1', policyAccountId: 'a1', componentId: 'aws-1', kind: 'enforce', enforcement: 'auto',
  actionClass: 'reversible', status: 'running', evaluation: null, counts: {}, message: null, dispatchedAt: '2026-11-02T00:00:01.000Z',
  requestedBy: null, createdAt: '2026-11-02T00:00:00.000Z', startedAt: '2026-11-02T00:00:02.000Z', finishedAt: null, ...overrides,
})

test('Overview shows the server totals and counts Azure subscriptions as accounts', async () => {
  const page = await mountPages({
    inventory: [
      { id: 'aws-1', hostname: '123456789012', type: ['aws-account'] },
      { id: 'az-1', hostname: '11111111-2222-4333-8444-555555555555', type: ['azure-subscription'] },
      { id: 'srv-1', hostname: 'splunk.example', type: ['server'] },
    ],
    respond: ({ path }) =>
      path === '/policies' ? [policy('p1', 'stopped-ec2', 'policies: []'), policy('p2', 'untagged-vm', null)]
        : { since: '2026-11-25T00:00:00.000Z', recentRuns: 1234, matchedInLatestPreviews: 5678, latestByPolicy: [run({ status: 'succeeded' })] },
  })
  try {
    await page.show('OverviewPage')
    await page.until(() => page.stat('Runs in last 7 days') === '1234', 'the run total')

    assert.equal(page.stat('Latest preview matches'), '5678')
    assert.equal(page.stat('Policies compiled'), '1 of 2')
    assert.equal(page.stat('Accounts connected'), '2')
    assert.deepEqual(page.calls.map((call) => call.path).sort(), ['/policies', '/runs/summary'])

    const text = page.document.body.textContent ?? ''
    assert.ok(!text.includes('No accounts connected'))
    assert.ok(text.includes('Succeeded'), 'the last run of a policy comes from the summary')
    assert.ok(text.includes('Never run'))
  } finally {
    page.close()
  }
})

test('Overview treats a tenant with only Azure subscriptions as connected', async () => {
  const page = await mountPages({
    inventory: [{ id: 'az-1', hostname: '11111111-2222-4333-8444-555555555555', type: ['azure-subscription'] }],
    respond: ({ path }) => (path === '/policies' ? [] : { since: '', recentRuns: 0, matchedInLatestPreviews: 0, latestByPolicy: [] }),
  })
  try {
    await page.show('OverviewPage')
    await page.until(() => page.stat('Accounts connected') === '1', 'the account count')
    assert.ok(!(page.document.body.textContent ?? '').includes('No accounts connected'))
  } finally {
    page.close()
  }
})

async function openActiveRun(onConfirm: () => boolean) {
  const respond = ({ method, path }: ApiCall) => {
    if (method === 'POST') return run({ status: 'cancelled' })
    if (path === '/policies') return [policy('p1', 'stopped-ec2', 'policies: []')]
    if (path.startsWith('/runs?')) return [run()]
    return { run: run(), matches: [], actions: [], policy: policy('p1', 'stopped-ec2', 'policies: []') }
  }
  const page = await mountPages({ respond, onConfirm })
  await page.show('RunsPage')
  await page.until(() => page.document.querySelector('tbody tr td strong') !== null, 'the runs table')
  page.document.querySelector<HTMLElement>('tbody tr')!.click()
  await page.until(() => page.button('Cancel run') !== undefined, 'the run detail')
  return page
}

const cancelRequests = (calls: ApiCall[]) => calls.filter((call) => call.method === 'POST')

test('Cancel run asks for confirmation and does nothing when it is declined', async () => {
  const page = await openActiveRun(() => false)
  try {
    page.button('Cancel run')!.click()
    await page.until(() => page.confirmations.length === 1, 'the confirmation')

    const asked = page.confirmations[0]
    assert.equal(asked.title, 'Cancel enforcement run?')
    assert.equal(asked.variant, 'danger')
    assert.match(asked.message, /"stopped-ec2"/)
    assert.match(asked.message, /not rolled back/)
    assert.equal(asked.confirmText, 'Cancel run')

    await new Promise((done) => setTimeout(done, 50))
    assert.deepEqual(cancelRequests(page.calls), [])
  } finally {
    page.close()
  }
})

test('Cancel run sends the cancellation once it is confirmed', async () => {
  const page = await openActiveRun(() => true)
  try {
    page.button('Cancel run')!.click()
    await page.until(() => cancelRequests(page.calls).length === 1, 'the cancel request')
    assert.deepEqual(cancelRequests(page.calls), [{ method: 'POST', path: '/runs/run-1/cancel' }])
    assert.equal(page.confirmations.length, 1)
  } finally {
    page.close()
  }
})
