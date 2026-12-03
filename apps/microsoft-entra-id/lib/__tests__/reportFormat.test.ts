import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_VALUE, columnLabel, describeValue, isNestedValue, prettyJson, reportCell, rowLabel } from '../reportFormat'
import { ENTRA_REPORTS } from '../reportDefinitions'

const UTC = { locale: 'en-US', timeZone: 'UTC' }

const NESTED_SAMPLES: Record<string, unknown> = {
  status: { errorCode: 50126, failureReason: 'Invalid username or password.', additionalDetails: null },
  initiatedBy: { app: null, user: { id: 'u1', displayName: 'Ada Lovelace', userPrincipalName: 'ada@contoso.com' } },
  targetResources: [{ id: 'g1', displayName: 'Finance', type: 'Group', modifiedProperties: [{ displayName: 'Description', newValue: '"x"' }] }],
  servicePlans: [
    { servicePlanId: 'a', servicePlanName: 'EXCHANGE_S_ENTERPRISE', provisioningStatus: 'Success' },
    { servicePlanId: 'b', servicePlanName: 'TEAMS1', provisioningStatus: 'Success' },
    { servicePlanId: 'c', servicePlanName: 'SHAREPOINTWAC', provisioningStatus: 'Success' },
    { servicePlanId: 'd', servicePlanName: 'YAMMER_ENTERPRISE', provisioningStatus: 'Success' },
  ],
  prepaidUnits: { enabled: 25, suspended: 0, warning: 0, lockedOut: 0 },
  assignedLicenses: [{ skuId: 's1', disabledPlans: [] }],
  scheduleInfo: { startDateTime: '2026-12-02T10:00:00Z', expiration: { type: 'afterDuration', duration: 'PT8H' } },
  supportedServices: ['Email', 'OfficeCommunicationsOnline'],
  deep: { a: { b: { c: { d: { e: 1 } } } } },
}

test('nested report values never render as [object Object] or raw JSON', () => {
  for (const [name, value] of Object.entries(NESTED_SAMPLES)) {
    const { text, hasMore } = reportCell(value, UTC)
    assert.ok(!text.includes('[object Object]'), `${name}: ${text}`)
    assert.ok(!/[{}"]/.test(text), `${name} shows raw JSON: ${text}`)
    assert.ok(text.length > 0 && text.length <= 80, `${name} is ${text.length} characters`)
    assert.equal(hasMore, true, `${name} offers its full value`)
  }
})

test('objects are summarized by name or by their leading fields', () => {
  assert.equal(describeValue(NESTED_SAMPLES.status, UTC), 'Error code: 50126, Failure reason: Invalid username or password.')
  assert.equal(describeValue(NESTED_SAMPLES.initiatedBy, UTC), 'User: Ada Lovelace')
  assert.equal(describeValue(NESTED_SAMPLES.prepaidUnits, UTC), 'Enabled: 25, Suspended: 0, Warning: 0 +1 more')
  assert.equal(describeValue(NESTED_SAMPLES.scheduleInfo, UTC), 'Start date time: Dec 2, 2026, 10:00 AM, Expiration: Type: afterDuration, Duration: PT8H')
  assert.equal(describeValue({ id: 'only-id' }, UTC), 'only-id')
})

test('arrays list what they hold and count what is left over', () => {
  assert.equal(describeValue(NESTED_SAMPLES.targetResources, UTC), 'Finance')
  assert.equal(describeValue(NESTED_SAMPLES.servicePlans, UTC), 'EXCHANGE_S_ENTERPRISE, TEAMS1, SHAREPOINTWAC +1 more')
  assert.equal(describeValue(NESTED_SAMPLES.supportedServices, UTC), 'Email, OfficeCommunicationsOnline')
  assert.equal(describeValue(NESTED_SAMPLES.assignedLicenses, UTC), '1 item')
  assert.equal(describeValue([{ skuId: 's1' }, { skuId: 's2' }], UTC), '2 items')
})

test('scalars read naturally: dates are formatted, booleans are words, blanks are a dash', () => {
  assert.equal(describeValue('2026-12-02T10:15:30Z', UTC), 'Dec 2, 2026, 10:15 AM')
  assert.equal(describeValue('2026-12-02T10:15:30.1234567+00:00', UTC), 'Dec 2, 2026, 10:15 AM')
  assert.equal(describeValue('2026-12-02', UTC), '2026-12-02')
  assert.equal(describeValue(true), 'Yes')
  assert.equal(describeValue(false), 'No')
  assert.equal(describeValue(0), '0')
  for (const blank of [null, undefined, '', [], {}]) assert.equal(describeValue(blank), EMPTY_VALUE)
  assert.deepEqual(reportCell(null), { text: EMPTY_VALUE, hasMore: false })
  assert.deepEqual(reportCell('Ada'), { text: 'Ada', hasMore: false })
})

test('a long value is cut to fit a cell and flagged as having more', () => {
  const cell = reportCell('x'.repeat(500))
  assert.equal(cell.text.length, 80)
  assert.ok(cell.text.endsWith('…'))
  assert.equal(cell.hasMore, true)
  assert.equal(describeValue('x'.repeat(500)).length, 500)
})

test('every declared report column gets a readable heading', () => {
  assert.equal(columnLabel('userPrincipalName'), 'User principal name')
  assert.equal(columnLabel('@odata.type'), 'Type')
  assert.equal(columnLabel('id'), 'ID')
  assert.equal(columnLabel('skuId'), 'SKU ID')
  assert.equal(columnLabel('ipAddress'), 'IP address')
  assert.equal(columnLabel('ttl'), 'TTL')
  for (const report of ENTRA_REPORTS) {
    for (const column of report.columns) assert.match(columnLabel(column), /^[A-Z][A-Za-z0-9 ]+$/, `${report.id}.${column}`)
  }
})

test('rows are named for headings and the detail view keeps the whole value', () => {
  assert.equal(rowLabel({ id: 'u1', displayName: 'Ada Lovelace' }, 3), 'Ada Lovelace')
  assert.equal(rowLabel({ skuPartNumber: 'ENTERPRISEPACK' }, 3), 'Record 3')
  assert.equal(rowLabel({ id: 'u1' }, 3), 'u1')
  assert.equal(isNestedValue(NESTED_SAMPLES.status), true)
  assert.equal(isNestedValue('text'), false)
  assert.deepEqual(JSON.parse(prettyJson(NESTED_SAMPLES.deep)), NESTED_SAMPLES.deep)
  assert.ok(prettyJson(NESTED_SAMPLES.status).includes('\n  "errorCode": 50126'))
})
