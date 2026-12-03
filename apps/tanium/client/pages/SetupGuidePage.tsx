import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Tanium',
    content: (
      <p>
        Authenticate to the Tanium REST v2 API one of two ways. Preferred: create an{' '}
        <strong>API token</strong> in Tanium under{' '}
        <strong>Administration → Permissions → API Tokens</strong> (shown once at creation). Alternative:
        a Tanium <strong>username and password</strong>, which the app exchanges for a session at deploy
        time.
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
            <strong>Endpoint</strong> — your Tanium Server / Tanium Cloud host (its HTTPS address on 443)
          </li>
          <li>
            <strong>API token</strong> — the API token you created, or a Tanium{' '}
            <strong>Username</strong> and <strong>Password</strong> instead
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Tanium is reachable and the token or password authenticates
          (GET <code>/api/v2/system_status</code>). Saving the connection also registers the Tanium server
          as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Tanium <strong>Computer Groups</strong>{' '}
        configuration type, author your groups (name + a filter expression such as{' '}
        <code>Operating System contains Windows</code>), and deploy through the pipeline. Drift detection
        and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Tanium — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
