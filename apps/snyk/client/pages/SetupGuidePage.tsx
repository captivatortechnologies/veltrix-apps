import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service-account token in Snyk',
    content: (
      <p>
        In Snyk, create a <strong>service account</strong> (Settings &gt; Service accounts) with a role
        scoped to what this app manages, and copy its API token. A service-account token is preferred
        over a personal token for automation.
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
        <p>On the Connections page, add a connection with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Snyk region API host — <code>api.snyk.io</code> (US),{' '}
            <code>api.eu.snyk.io</code> (EU) or <code>api.au.snyk.io</code> (AU)
          </li>
          <li>
            <strong>API token</strong> — the Snyk service-account token
          </li>
        </ul>
        <p>
          The app sends the token as <code>Authorization: token &lt;token&gt;</code>. Snyk tokens are
          region-scoped — use the region host that matches the account. Saving the connection also
          registers the host as a <code>snyk-org</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Organization ID',
    content: (
      <p>
        Set the <strong>Organization ID</strong> app setting (Snyk: Settings &gt; General &gt;
        Organization ID). Most Snyk configuration is org-scoped, so it is required for deployments.
      </p>
    ),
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

/** Snyk — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
