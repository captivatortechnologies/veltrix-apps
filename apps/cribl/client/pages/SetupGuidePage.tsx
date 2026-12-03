import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Prepare credentials in Cribl',
    content: (
      <>
        <p>Cribl authenticates one of two ways:</p>
        <ul>
          <li>
            For a self-managed <strong>on-prem Leader</strong>, use a Cribl{' '}
            <strong>username and password</strong> — the app exchanges them at{' '}
            <code>POST /api/v1/auth/login</code> for a short-lived Bearer token.
          </li>
          <li>
            For <strong>Cribl.Cloud</strong>, obtain a <strong>Bearer token</strong> from your API
            credentials (OAuth client-credentials at <code>login.cribl.cloud/oauth/token</code>).
          </li>
        </ul>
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
            <strong>Endpoint</strong> — your Cribl endpoint (the Leader's host — on-prem defaults to port{' '}
            <code>9000</code>; Cribl.Cloud is on <code>443</code>)
          </li>
          <li>
            <strong>Username</strong> and <strong>Password</strong> — the Cribl username and password,
            for an on-prem Leader
          </li>
          <li>
            <strong>Bearer token</strong> — the Bearer token, for Cribl.Cloud
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Cribl is reachable and the credentials authenticate (obtain a
          Bearer, then <code>GET /api/v1/system/info</code>). Saving the connection also registers the
          Cribl Leader as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Cribl <strong>Pipelines</strong>{' '}
        configuration type, author your pipelines (an id, a target Worker Group, and the Function chain as
        conf JSON), and deploy through the pipeline. Drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cribl — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
