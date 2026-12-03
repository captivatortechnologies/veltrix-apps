import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Deploy the SCIM Bridge',
    content: (
      <>
        <p>
          This app manages 1Password through the <strong>1Password SCIM Bridge</strong> - a small,
          self-hosted service that 1Password's supported identity providers (Google Workspace,
          JumpCloud, Microsoft Entra ID, Okta, OneLogin, Rippling) use to provision users and manage
          Groups. Deploy one (Docker, Kubernetes, or a cloud container platform) if you don't already
          have one running for your identity provider.
        </p>
        <p>
          During setup you'll be given a <strong>bearer token</strong> (the <code>scimsession</code>{' '}
          credential) - the same token your identity provider uses, and what this app authenticates
          with too.
        </p>
      </>
    ),
    action: { label: '1Password SCIM examples', href: 'https://github.com/1Password/scim-examples' },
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
            <strong>Endpoint</strong> - the SCIM Bridge's own base URL (e.g.{' '}
            <code>https://scim.example.com</code> - no trailing slash, no <code>/scim/v2</code> path)
          </li>
          <li>
            <strong>SCIM Bridge Bearer Token</strong> - the bridge's bearer token. No username is
            needed.
          </li>
        </ul>
        <p>
          The app sends the token as <code>Authorization: Bearer &lt;token&gt;</code> on every request
          - the same header used by <code>curl</code> against the bridge's own <code>/health</code>{' '}
          endpoint. Use Test on the connection to confirm it works.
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
        this app never manages Vaults or the items inside them (1Password's Connect API has no
        config-as-code surface for either), Service Accounts (no REST API exists), or a hard delete of a
        User/Group (not documented by the bridge - see README Coverage).
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** 1Password - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
