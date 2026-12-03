import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ENTRA_OPERATIONS, type EntraOperation } from '../operationDefinitions'
import { describeTarget, operationAction, operationConfirmation, retypedTargetField, targetRetyped } from '../operationConfirmation'

const ID = '11111111-1111-1111-1111-111111111111'
const operation = (id: string): EntraOperation => {
  const found = ENTRA_OPERATIONS.find((candidate) => candidate.id === id)
  assert.ok(found, id)
  return found
}

/** The `requiresPermission` block the manifest declares for an operation. */
function manifestPermission(manifest: string, id: string): { resource: string; action: string } {
  const start = manifest.indexOf(`  - id: ${id}\n`)
  assert.ok(start >= 0, `${id} is declared in the manifest`)
  const next = manifest.indexOf('\n  - id:', start + 1)
  const block = manifest.slice(start, next < 0 ? manifest.length : next)
  const resource = /requiresPermission:\s+resource: (\S+)\s+action: (\S+)/.exec(block)
  assert.ok(resource, `${id} declares requiresPermission`)
  return { resource: resource[1], action: resource[2] }
}

test('the permission the page checks is the one the manifest makes the platform enforce', () => {
  const manifest = readFileSync('apps/microsoft-entra-id/manifest.yaml', 'utf8').replace(/\r\n/g, '\n')
  for (const definition of ENTRA_OPERATIONS) {
    assert.deepEqual(
      { resource: definition.resource, action: operationAction(definition) },
      manifestPermission(manifest, definition.id),
      definition.id,
    )
  }
})

test('the confirmation names the operation, its target, the connection and the consequence', () => {
  const asked = operationConfirmation(operation('delete-cloud-user'), 'Production tenant', { userId: ID })
  assert.equal(asked.title, 'Delete Cloud User?')
  assert.equal(asked.confirmText, 'Delete Cloud User')
  assert.equal(asked.variant, 'danger')
  assert.ok(asked.message.includes(`User object ID ${ID}`))
  assert.ok(asked.message.includes('"Production tenant"'))
  assert.ok(asked.message.includes('Soft-deletes a cloud-managed user.'))
})

test('removals are danger, every other change is a warning', () => {
  for (const definition of ENTRA_OPERATIONS) {
    const expected = definition.method === 'DELETE' ? 'danger' : 'warning'
    assert.equal(operationConfirmation(definition, 'c', {}).variant, expected, definition.id)
  }
  assert.equal(operationConfirmation(operation('invite-guest'), 'c', {}).variant, 'warning')
})

test('the target is read from the entered values and skips bulky or absent ones', () => {
  assert.equal(describeTarget(operation('create-domain'), { id: 'example.test' }), 'Domain name example.test')
  assert.equal(describeTarget(operation('add-group-member'), { groupId: ID, objectId: ID }), `Group ID ${ID}, Member object ID ${ID}`)
  assert.equal(describeTarget(operation('risky-users-dismiss'), { userIds: JSON.stringify([ID, ID]) }), '2 entries in User object IDs (JSON array)')
  assert.equal(describeTarget(operation('risky-users-dismiss'), { userIds: 'not json' }), 'the selected tenant')
  assert.equal(describeTarget(operation('provision-on-demand'), { parameters: '{"a":1}' }), 'the selected tenant')
  assert.equal(describeTarget(operation('create-domain'), {}), 'the selected tenant')
})

test('only the permanent delete asks for its target to be typed again', () => {
  const retyped = ENTRA_OPERATIONS.filter((definition) => retypedTargetField(definition)).map((definition) => definition.id)
  assert.deepEqual(retyped, ['permanently-delete-directory-object'])

  const permanent = operation('permanently-delete-directory-object')
  assert.equal(retypedTargetField(permanent)?.key, 'objectId')
  assert.equal(targetRetyped(permanent, { objectId: ID }, ''), false)
  assert.equal(targetRetyped(permanent, { objectId: ID }, 'something else'), false)
  assert.equal(targetRetyped(permanent, {}, ''), false)
  assert.equal(targetRetyped(permanent, { objectId: ID }, ` ${ID.toUpperCase()} `), true)
  assert.equal(targetRetyped(operation('delete-cloud-user'), { userId: ID }, ''), true)
})
