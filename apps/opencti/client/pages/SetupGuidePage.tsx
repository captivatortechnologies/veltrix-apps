import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Copy an API token in OpenCTI',
    content: (
      <p>
        In OpenCTI, open your <strong>Profile → API access</strong> and copy your personal API token
        (or create a dedicated service user with the right permissions and use its token).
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
            <strong>Endpoint</strong> — your OpenCTI host (its HTTPS address), e.g.{' '}
            <code>opencti.example.com</code>
          </li>
          <li>
            <strong>API token</strong> — the API token. OpenCTI authenticates with the token alone (sent
            as a Bearer token) — no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify OpenCTI is reachable and the token authenticates (a GraphQL{' '}
          <code>about {'{'} version {'}'}</code> query). Saving the connection also registers the OpenCTI
          platform as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the OpenCTI{' '}
        <strong>Marking Definitions</strong> configuration type, author your markings (type, definition,
        color, order), and deploy through the pipeline. Drift detection and rollback are handled per
        type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** OpenCTI — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
