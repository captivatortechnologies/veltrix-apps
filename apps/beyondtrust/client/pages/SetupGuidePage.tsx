import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API registration in BeyondInsight',
    content: (
      <p>
        In BeyondInsight, go to <strong>Configuration → General → API Registrations</strong> and create
        (or reuse) an API registration. Copy its <strong>API key</strong>, and note a BeyondInsight user
        with API access to run the calls as (the <strong>run-as user</strong>).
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
            <strong>Endpoint</strong> — your BeyondInsight / Password Safe host (its HTTPS address on
            443, e.g. <code>passwordsafe.example.com</code> — the app appends{' '}
            <code>/BeyondTrust/api/public/v3</code>)
          </li>
          <li>
            <strong>Run-as user</strong> — the BeyondInsight user with API access
          </li>
          <li>
            <strong>API key</strong> — the API registration's key
          </li>
        </ul>
        <p>
          Password Safe authenticates the API key with the header{' '}
          <code>PS-Auth key=&lt;api-key&gt;; runas=&lt;user&gt;;</code> at{' '}
          <code>POST /Auth/SignAppIn</code>. If the registration requires a user password, add it to the
          connection as well.
        </p>
        <p>
          Use <strong>Test</strong> to verify Password Safe is reachable and the API key and run-as user
          authenticate (<code>POST /Auth/SignAppIn</code>). Saving the connection also registers the
          Password Safe host as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the BeyondTrust{' '}
        <strong>Functional Accounts</strong> configuration type, author your accounts (platform ID,
        account name, domain, display name, elevation), and deploy through the pipeline. Deploy creates
        any account that is missing; drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** BeyondTrust Password Safe — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
