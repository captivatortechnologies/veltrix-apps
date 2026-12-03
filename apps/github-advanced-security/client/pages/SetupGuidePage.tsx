import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a token in GitHub',
    content: (
      <p>
        In GitHub, create a token for a user (or GitHub App) with permission to administer the target
        repositories. A fine-grained personal access token needs the repository{' '}
        <strong>Administration</strong> and <strong>Code security</strong> (read &amp; write) permissions;
        a classic token needs the <strong>repo</strong> and <strong>security_events</strong> scopes.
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
            <strong>Endpoint</strong> — <code>api.github.com</code> (GitHub.com) or your GitHub Enterprise
            Server host
          </li>
          <li>
            <strong>Personal access token</strong> — the token you created. GitHub authenticates with the
            token alone (sent as a Bearer token); no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify GitHub is reachable and the token authenticates (GET{' '}
          <code>/user</code>). Saving the connection also registers a GitHub deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the <strong>Repository Security</strong>{' '}
        configuration type, add repositories by <code>owner/repo</code>, toggle the security features you
        want enabled, and deploy through the pipeline. Drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** GitHub Advanced Security — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
