import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service account in Qualys',
    content: (
      <p>
        In Qualys, create a dedicated <strong>service account</strong> (Users) with{' '}
        <strong>API access</strong> enabled and a role scoped to what this app manages. Qualys
        authenticates with HTTP Basic (username + password).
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
      <>
        <p>On the Connections page, add a connection (Username / Password auth method) with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Qualys API server. Find it under{' '}
            <strong>Help &gt; About</strong> in the Qualys UI — e.g. <code>qualysapi.qualys.com</code>{' '}
            (US1), <code>qualysapi.qg2.apps.qualys.com</code> (US2) or{' '}
            <code>qualysapi.qg1.apps.qualys.eu</code> (EU1)
          </li>
          <li>
            <strong>Qualys username</strong> — the Qualys account username
          </li>
          <li>
            <strong>Password</strong> — the account password
          </li>
        </ul>
        <p>
          The app sends these as <code>Authorization: Basic …</code> with the required{' '}
          <code>X-Requested-With</code> header to your platform's <code>/api/2.0/fo/</code> endpoints.
          Saving the connection also registers the API server as a <code>qualys-platform</code> deploy
          target.
        </p>
        <p>
          Each subscription lives on exactly one platform; using the wrong platform URL returns an
          authentication error even with valid credentials.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Qualys — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
