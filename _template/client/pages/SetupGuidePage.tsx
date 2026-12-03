import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in My Security Tool',
    content: (
      <p>
        In <strong>Settings → API</strong>, create a token with permission to read and write the
        configuration this app manages. Copy it; it is shown once.
      </p>
    ),
  },
  {
    title: 'Create an environment',
    content: (
      <p>
        Every connection and deployment belongs to an environment, such as Production. Create one if
        your organization has none yet.
      </p>
    ),
    action: { label: 'Open Environments', href: '/environments' },
    completes: 'environment',
  },
  {
    title: 'Add a connection',
    content: (
      <p>
        On the Connections page, add a connection with the API endpoint and the token, then use{' '}
        <strong>Test</strong> to check that it can be reached.
      </p>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Pick a configuration type from the app's navigation, create a configuration, validate it and
        deploy it to an environment.
      </p>
    ),
    completes: 'deployment',
  },
]

/** Setup Guide. The platform adds the list of what the app manages from the manifest. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
