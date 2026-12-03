import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an access token in Graylog',
    content: (
      <p>
        Graylog authenticates over its REST API with HTTP Basic. Use either a Graylog{' '}
        <strong>user</strong> (username + password) or — recommended — an <strong>access token</strong>.
        Create a token in Graylog under <strong>System → Users →</strong> your user{' '}
        <strong>→ Edit tokens</strong>.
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
            <strong>Endpoint</strong> — your Graylog node (its REST API address — the default port is
            9000; include a scheme for a non-default setup), e.g. <code>graylog.example.com</code> or{' '}
            <code>http://graylog.example.com:9000</code>
          </li>
          <li>
            <strong>Access token</strong> — the token you created; or a Graylog{' '}
            <strong>Username</strong> and <strong>Password</strong>. An access token is sent as the
            username with the literal password <code>token</code>, so no username is needed with it.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Graylog is reachable and the credential authenticates (GET{' '}
          <code>/api/system</code>). Saving the connection also registers the Graylog node as a deploy
          target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Graylog <strong>Streams</strong>{' '}
        configuration type, author your streams (title, description, matching type, rules), and deploy
        through the pipeline. Every write carries the required <code>X-Requested-By</code> CSRF header.
        Drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Graylog — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
