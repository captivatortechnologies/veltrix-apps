import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API credential in OneLogin',
    content: (
      <>
        <p>
          In the OneLogin admin console, go to <strong>Developers &gt; API Credentials</strong>,
          click <strong>New Credential</strong>, and grant it the <strong>Manage All</strong> scope
          (or a narrower scope covering what this app manages).
        </p>
        <p>
          Copy the credential's <strong>Client ID</strong> and <strong>Client Secret</strong> - the
          secret is shown once.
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
            <strong>Endpoint</strong> - your OneLogin <strong>subdomain</strong> (e.g. <code>acme</code>{' '}
            or <code>acme.onelogin.com</code> - the same address you use to log in)
          </li>
          <li>
            <strong>API Credential Client ID</strong> - the API credential's Client ID
          </li>
          <li>
            <strong>API Credential Client Secret</strong> - the API credential's Client Secret
          </li>
        </ul>
        <p>
          OneLogin has no separate region/data-center API host to select - the subdomain alone
          identifies the account. The app exchanges the Client ID and Client Secret for a short-lived
          access token via the OAuth2 <code>client_credentials</code> grant on every deploy. Saving the
          connection also registers the <strong>onelogin-account</strong> deploy target.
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
        Author a configuration in the Configuration Canvas and deploy it through the
        pipeline. Note: OneLogin protects the account's <strong>master brand</strong> and does not
        expose Groups as a writable API (directory-synced or admin-console-managed only) - this
        app never touches either.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** OneLogin - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
