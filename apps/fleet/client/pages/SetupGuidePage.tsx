import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Fleet',
    content: (
      <p>
        In Fleet, create an API-only user (or reuse an admin) and generate its <strong>API token</strong>{' '}
        for Veltrix.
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
            <strong>Endpoint</strong> — your <strong>Fleet server's HTTPS host</strong> (fleetdm default
            8080; hosted commonly 443), e.g. <code>fleet.example.com</code>
          </li>
          <li>
            <strong>API token</strong> — the Fleet API token you generated
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the server is reachable and the token authenticates (GET{' '}
          <code>/api/v1/fleet/me</code>). Saving the connection also registers the Fleet server as a
          deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick a Fleet configuration type (Saved Queries),
        author your items, and deploy through the pipeline. Drift detection and rollback are handled per
        type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Fleet — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
