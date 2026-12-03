import type React from 'react'
import type { CredentialSummary, EnvironmentRef } from '../client'
import type { ConnectionAuthType, SelectChoice } from './types'

/** `aws_account_id` → "Aws account id" — the fallback label for an up-front setting. */
export function humanizeKey(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : key
}

/** Display labels for environment-type values (kept in sync with the platform env-type list). */
const ENV_TYPE_LABELS: Record<string, string> = {
  production: 'Production',
  'pre-production': 'Pre-production',
  staging: 'Staging',
  qa: 'QA',
  uat: 'UAT',
  development: 'Development',
  testing: 'Testing',
  sandbox: 'Sandbox',
  dr: 'DR (Disaster Recovery)',
  demo: 'Demo',
  other: 'Other',
}
export const envTypeLabel = (t: string): string => ENV_TYPE_LABELS[t] ?? t

// Map the auth choice to/from the platform credential `type`. Token secrets are
// only encrypted at rest for 'API_KEY'/'TOKEN' — so token auth stores 'TOKEN'.
export function toCredentialType(authType: string): string {
  return authType === 'token' ? 'TOKEN' : 'PASSWORD'
}

export function fromCredentialType(type: string | null | undefined): ConnectionAuthType {
  return type === 'TOKEN' ? 'token' : 'password'
}

/** What a row's controls call the connection, for their accessible names. */
export function connectionLabel(row: Pick<CredentialSummary, 'name'>): string {
  return row.name?.trim() || 'unnamed connection'
}

/** Options for an Environment picker, led by a placeholder that says when there are none. */
export function environmentSelectOptions(environments: EnvironmentRef[]): SelectChoice[] {
  return [
    { value: '', label: environments.length ? '— Select environment —' : '— No environments —' },
    ...environments.map((e) => ({ value: e.id, label: e.name })),
  ]
}

export const visuallyHidden: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
}
