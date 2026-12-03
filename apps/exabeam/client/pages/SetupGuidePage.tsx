import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Exabeam',
    content: (
      <>
        <p>
          In the Exabeam console, go to <strong>Settings &gt; API Keys</strong> and create a new key.
          Give it a descriptive name and assign it a permission set that covers{' '}
          <strong>Correlation Rules</strong> (read/write).
        </p>
        <p>
          Copy the generated <strong>Key</strong> and <strong>Secret</strong> immediately - both are
          shown only once, in plain text.
        </p>
        <p>
          Exabeam's own guidance: tokens minted from this key are valid for about 4 hours, and the key
          is capped at roughly 6 token requests per 24 hours - this app respects that by caching the
          token for its full lifetime rather than re-authenticating per request.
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
            <strong>Endpoint</strong> - any short, non-blank label. Exabeam has no per-tenant id in its
            API URLs - the tenant is fully identified by the API Key itself - so the endpoint is never
            read by this app (the platform still needs one to create the deploy target).
          </li>
          <li>
            <strong>API Key</strong> - the API Key
          </li>
          <li>
            <strong>API Key Secret</strong> - the API Key Secret
          </li>
        </ul>
        <p>
          The app exchanges these for a short-lived access token via the OAuth2{' '}
          <code>client_credentials</code> grant against <code>/auth/v1/token</code>. Saving the
          connection also registers the tenant as an <code>exabeam-tenant</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Region',
    content: (
      <p>
        Set the app's <strong>Region</strong> setting to match where your Exabeam tenant is provisioned
        (US West / US East / Singapore / Japan / EU / Australia / Canada / Switzerland / South America
        / UK) - it does not auto-detect, and the wrong region will fail every request.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>Author correlation rules in the Configuration Canvas and deploy them through the pipeline.</p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Exabeam - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
