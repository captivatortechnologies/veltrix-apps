import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service account in the InsightVM Security Console',
    content: (
      <p>
        In the InsightVM Security Console, create a <strong>service account</strong> (Administration
        &gt; Users) with a role scoped to what this app manages. Prefer a <strong>non-2FA</strong>{' '}
        account for automation — the console API uses HTTP Basic auth.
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
        <p>On the Connections page, add a connection (Username / Password auth method) with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Security Console host (e.g.{' '}
            <code>console.example.com:3780</code>). Port <code>3780</code> is assumed when omitted.
          </li>
          <li>
            <strong>Console username</strong> — the console username
          </li>
          <li>
            <strong>Password</strong> — the console password
          </li>
        </ul>
        <p>
          The app sends these as <code>Authorization: Basic …</code> to{' '}
          <code>https://&lt;console&gt;:3780/api/3</code>. Saving the connection also registers the
          console as an <code>insightvm-console</code> deploy target.
        </p>
        <p>
          The console API is served over HTTPS with a self-signed certificate by default — the platform
          host must trust the console's certificate.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: '2FA accounts only: set the 2FA token',
    content: (
      <p>
        For a 2FA account, set the <strong>2FA Token</strong> app setting per run.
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

/** Rapid7 InsightVM — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
