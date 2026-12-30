import test from 'node:test'
import assert from 'node:assert/strict'
import { githubApiVersion } from '../githubApi'

test('pin REST versions separately for GitHub.com and GitHub Enterprise Server', () => {
  assert.equal(githubApiVersion('https://api.github.com/'), '2026-03-10')
  assert.equal(githubApiVersion('https://api.github.com.example.org/api/v3'), '2022-11-28')
})
