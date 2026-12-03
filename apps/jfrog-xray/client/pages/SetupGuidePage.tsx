import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an access token in the JFrog Platform',
    content: (
      <>
        <p>
          In the JFrog Platform, go to <strong>Administration &gt; User Management &gt; Access
          Tokens</strong> and generate a token scoped to a user or group that has been granted the Xray{' '}
          <strong>Manage Policies</strong>, <strong>Read Policies</strong> and{' '}
          <strong>Manage Watches</strong> permissions (the last one also covers ignore rules and custom
          issues) plus <strong>Manage Xray Metadata</strong> for custom issues specifically. Copy the
          token — JFrog shows it once.
        </p>
        <p>
          The legacy API Key (<code>X-JFrog-Art-Api</code>) reached End of Life at the end of 2024 and
          cannot be used — this app authenticates with an Access Token only.
        </p>
      </>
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
            <strong>Endpoint</strong> — your JFrog Platform base URL — the same host you use for
            Artifactory and Xray (e.g. <code>mycompany.jfrog.io</code>, or your self-hosted front door).
            Requests go to <code>https://&lt;host&gt;/xray/api/…</code>.
          </li>
          <li>
            <strong>Access token</strong> — the JFrog Platform Access Token. No username is required — a
            JFrog Access Token is self-contained.
          </li>
        </ul>
        <p>
          Saving the connection also registers the <strong>jfrog-xray-instance</strong> deploy target.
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

/** JFrog Xray — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
