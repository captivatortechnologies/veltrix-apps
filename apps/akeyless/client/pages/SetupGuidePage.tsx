import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API Key auth method in Akeyless',
    content: (
      <>
        <p>
          In the Akeyless Console, go to <strong>Auth Methods -&gt; New -&gt; API Key</strong> and
          create a dedicated auth method for this app. Associate it with a role (or Akeyless's built-in
          Admin role) that can read and write everything this app manages.
        </p>
        <p>
          Copy the auth method's <strong>Access ID</strong> and <strong>Access Key</strong> - the key
          is shown once, at creation time.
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
            <strong>Endpoint</strong> - the Akeyless API host: <code>api.akeyless.io</code> (the public
            SaaS control plane), or a private Akeyless Gateway's URL if this account is managed through
            a self-hosted Gateway
          </li>
          <li>
            <strong>Access ID</strong> - the auth method's Access ID
          </li>
          <li>
            <strong>Access Key</strong> - the auth method's Access Key
          </li>
        </ul>
        <p>
          The app exchanges these for a short-lived token via <code>POST /auth</code> and sends that
          token as a <code>token</code> field inside every subsequent request's JSON body (Akeyless
          does not use an Authorization header). Saving the connection also registers the{' '}
          <code>akeyless-account</code> deploy target.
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
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Note:
        this app never reads, writes or diffs static, dynamic or rotated secret <em>values</em> - only
        the declarative objects that define auth, access and how secrets are produced or rotated. See
        the Overview page and this app's README for the full Coverage breakdown.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Akeyless - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
