import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkGmpResponse, GmpError, parseGmpStatus } from '../greenboneApi'

test('reject denied, unavailable and malformed listings before reconciliation', () => {
  for (const status of ['403', '429', '503', '', '2', '2xx', '2000']) {
    assert.throws(
      () => checkGmpResponse('<get_groups/>', '<get_groups_response status="' + status + '"/>'),
      GmpError,
    )
  }
  assert.throws(() => checkGmpResponse('<get_tasks/>', '<get_groups_response status="200"/>'), GmpError)
  assert.throws(() => checkGmpResponse('<get_tasks/>', '<get_tasks_response/>'), GmpError)
})

test('accept a successful empty list and leave conflict handling to the writer', () => {
  checkGmpResponse('<get_groups/>', '<get_groups_response status="200"/>')
  const conflict = '<create_group_response status="400" status_text="duplicate"/>'
  checkGmpResponse('<create_group/>', conflict)
  assert.equal(parseGmpStatus(conflict).ok, false)
})
