import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in HackerOne',
    content: (
      <>
        <p>
          In HackerOne, create an <strong>API token</strong> under{' '}
          <strong>Organization Settings → API Tokens</strong>. HackerOne shows the token as a pair: an{' '}
          <strong>identifier</strong> (the token name) and a <strong>token value</strong>. The token needs
          permission to read your programs and manage program scope so it can author Structured Scopes.
        </p>
        <p>
          HackerOne authenticates with <strong>HTTP Basic</strong> — the identifier is the username and the
          token value is the password (<code>Authorization: Basic base64(identifier:token)</code>).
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
            <strong>Endpoint</strong> — the API host is fixed at <code>api.hackerone.com</code>
          </li>
          <li>
            <strong>API username</strong> — the token's <strong>identifier</strong>
          </li>
          <li>
            <strong>API token</strong> — the <strong>token value</strong>
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the credential authenticates (<code>GET /me/programs</code>).
          Saving the connection also registers the HackerOne API as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Open the <strong>Configuration Canvas</strong>, pick the HackerOne{' '}
          <strong>Structured Scopes</strong> configuration type, and add a scope per asset: its{' '}
          <strong>program handle</strong>, the <strong>asset identifier</strong> and type, whether it is
          eligible for submission / bounty, its max severity and any tester instruction. Deploy through the
          pipeline — each asset is created or updated within its program (upsert by identifier), and drift
          detection and rollback are handled per scope.
        </p>
        <p>
          Note: HackerOne removed the program-level scope write endpoints from its public docs on
          2026-04-07 (assets are now managed via organization asset-management endpoints). Verify the write
          path against your live HackerOne API before relying on deploy in production.
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** HackerOne — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
