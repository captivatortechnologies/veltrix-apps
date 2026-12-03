import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const ENDPOINTS = ['/api/v2/policy/urllist', '/api/v2/policy/urllist/deploy']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a REST API v2 token in Netskope',
    content: (
      <>
        <p>
          In the Netskope admin console, go to <strong>Settings &gt; Tools &gt; REST API v2</strong>{' '}
          and create a <strong>New Token</strong>. Grant it these endpoints with{' '}
          <strong>Read + Write</strong> privilege:
        </p>
        <div>
          {ENDPOINTS.map((e) => (
            <Badge key={e} variant="primary" size="sm">
              {e}
            </Badge>
          ))}
        </div>
        <p>Copy the token value — Netskope shows it only once.</p>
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
            <strong>Endpoint</strong> — your tenant host (e.g. <code>acme.goskope.com</code>).
            Informational only — the host the app calls is set in the app's Tenant setting
          </li>
          <li>
            <strong>REST API v2 token</strong> — the REST API v2 token. No username is required.
          </li>
        </ul>
        <p>
          The app sends the token on every request as the <code>Netskope-Api-Token</code> header. Use{' '}
          <strong>Test</strong> to verify the token and endpoint privilege. Saving the connection also
          registers the <strong>netskope</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Tenant setting',
    content: (
      <p>
        Set the app's <strong>Tenant</strong> setting to your tenant host (e.g.{' '}
        <code>acme.goskope.com</code>).
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the
        pipeline. URL-list changes are <strong>staged</strong>, then the app issues a single
        <strong> deploy</strong> to apply all pending changes — note that deploy applies every
        pending url-list change on the tenant, so avoid editing url lists elsewhere at the same
        time.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Netskope — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
