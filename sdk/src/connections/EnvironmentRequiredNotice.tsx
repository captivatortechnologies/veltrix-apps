import React from 'react'
import { Alert } from '../ui'

/** Where the platform manages environments (deployment scopes). */
export const ENVIRONMENTS_PATH = '/environments'

/**
 * Shown in place of an empty Environment picker: a connection cannot be saved
 * without an environment, so say so and link to where one is created instead
 * of leaving a disabled Save button with no explanation.
 */
export function EnvironmentRequiredNotice({ subject = 'connection' }: { subject?: string }) {
  return (
    <Alert
      variant="warning"
      title="Create an environment first"
      action={<a href={ENVIRONMENTS_PATH}>Go to Environments</a>}
    >
      Every {subject} belongs to an environment (for example Production or Staging), and your
      organization has none yet. Create one, then come back to add this {subject}.
    </Alert>
  )
}
