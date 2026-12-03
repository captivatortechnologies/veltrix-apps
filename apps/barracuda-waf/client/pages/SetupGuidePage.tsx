import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Choose an admin account in Barracuda Cloud Control',
    content: (
      <p>
        You need a Barracuda Cloud Control admin account (or a role-based admin scoped to the account)
        that can manage the target Application. Its email and password authenticate every API call —
        exchanged for a short-lived session token via <code>POST /api_login/</code> and sent as the{' '}
        <code>auth-api</code> header — and drive everything this app manages.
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
        <p>On the Connections page, add a connection (Username &amp; password auth) with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — the <strong>exact Application name</strong> shown under
            Applications in the WAF-as-a-Service console (e.g. <code>my-app.example.com</code>)
          </li>
          <li>
            <strong>Admin email</strong> (Username) — the admin account's full email address
          </li>
          <li>
            <strong>Password</strong> — the admin account password
          </li>
        </ul>
        <p>
          Saving the connection also registers that Application as a <code>barracuda-waf</code> deploy
          target. Every configuration type in this app targets that one Application, addressed as{' '}
          <code>/applications/&lt;that-name&gt;/...</code> by the underlying API.
        </p>
        <p>Add one connection per Application you want to manage as code.</p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'MSP accounts only: set the Account ID',
    content: (
      <p>
        If this account is a Barracuda partner/MSP account acting on behalf of a managed sub-account,
        set the <strong>Account ID (MSP, optional)</strong> app setting to the target sub-account's id.
      </p>
    ),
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

/** Barracuda WAF-as-a-Service — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
