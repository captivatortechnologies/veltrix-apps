import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a dedicated user in Aqua',
    content: (
      <p>
        In the Aqua Console, create a dedicated user with a Role + Permission Set granting API access
        to the resources this app manages (Aqua's own guidance: use a dedicated "API Only" user for
        automation rather than a personal admin account).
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
            <strong>Endpoint</strong> — your Aqua <strong>Console base URL</strong> (self-hosted or
            single-tenant Aqua-hosted Console), e.g. <code>https://aqua.example.com</code>
          </li>
          <li>
            <strong>Aqua user (id/email)</strong> — the dedicated user's id/email
          </li>
          <li>
            <strong>Password</strong> — that user's password
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the Console is reachable and the user authenticates
          (session login via <code>POST /api/v1/login</code>, then{' '}
          <code>GET /api/v2/access_management/scopes/&lt;probe&gt;</code>). Saving the connection also
          registers an Aqua Security deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick an Aqua Security configuration type, author
        your policies, and deploy through the pipeline. Application Scopes are referenced by name from
        assurance and runtime policies — create the scopes a policy needs before (or in the same deploy
        as) the policy that references them. Drift detection and rollback are handled per type; turning
        a policy <em>off</em> (where the type has an Enabled toggle) removes it from Aqua rather than
        leaving a disabled object behind.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Aqua Security — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
