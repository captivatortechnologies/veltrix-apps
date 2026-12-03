import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Prepare an API account in Cybereason',
    content: (
      <p>
        In Cybereason, use (or create) a platform account with API access and permission to manage
        reputations. Cybereason authenticates with a session-cookie login (the app posts the account's
        username and password to <code>/login.html</code> and reuses the returned{' '}
        <code>JSESSIONID</code>).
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
        <p>On the Connections page, add a connection using password auth, with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your tenant URL (<code>https://&lt;tenant&gt;.cybereason.net</code>)
          </li>
          <li>
            <strong>Username</strong> — the account's username
          </li>
          <li>
            <strong>Password</strong> — the account's password
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Cybereason is reachable and the account authenticates (login →
          GET <code>/rest/classification/download</code>). Saving the connection also registers the
          Cybereason tenant as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Cybereason{' '}
        <strong>Custom Reputations</strong> configuration type, author your entries (key type, key,
        reputation, prevent execution, comment), and deploy through the pipeline. Drift detection and
        rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cybereason — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
