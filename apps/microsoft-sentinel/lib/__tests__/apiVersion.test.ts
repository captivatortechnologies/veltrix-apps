import test from 'node:test'
import assert from 'node:assert/strict'
import { SENTINEL_API_VERSION, SENTINEL_NRT_API_VERSION } from '../sentinel'

test('keep stable and preview request versions distinct', () => {
  assert.equal(SENTINEL_API_VERSION, '2025-09-01')
  assert.equal(SENTINEL_NRT_API_VERSION, '2025-10-01-preview')
})
