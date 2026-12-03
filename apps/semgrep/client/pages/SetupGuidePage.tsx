import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Semgrep',
    content: (
      <p>
        In the Semgrep AppSec Platform, go to <strong>Settings → Tokens</strong> and create an API
        token (a Team or Enterprise tier account is required). It authenticates every call as{' '}
        <code>Authorization: Bearer &lt;token&gt;</code>.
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
            <strong>Endpoint</strong> — leave it as <code>semgrep.dev</code>; the Semgrep base URL is
            fixed (<code>https://semgrep.dev/api/v1</code>)
          </li>
          <li>
            <strong>API token</strong> — the Semgrep API token
          </li>
        </ul>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the deployment slug',
    content: (
      <p>
        Set the app's <strong>Deployment Slug</strong> setting — your tenant identifier, found at{' '}
        <code>GET /api/v1/deployments</code> or in the Semgrep Settings. Then use <strong>Test</strong>{' '}
        on the connection to verify the token is valid (GET <code>/api/v1/deployments</code>) and that
        it can reach your deployment.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Open the <strong>Configuration Canvas</strong>, pick the Semgrep{' '}
        <strong>Project Settings</strong> configuration type, and author the projects you manage — the
        project name (e.g. <code>my-org/my-repo</code>), an optional primary branch, and the tag set.
        The project must already exist in Semgrep (created by connecting the repository and running a
        scan). Deploy through the pipeline; drift detection and rollback are handled for you.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Semgrep — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
