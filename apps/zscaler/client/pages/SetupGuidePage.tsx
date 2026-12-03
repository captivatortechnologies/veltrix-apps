import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API client in Zidentity',
    content: (
      <>
        <p>
          In the <strong>Zidentity Admin portal</strong>, create an <strong>API client</strong>{' '}
          (client-credentials). Grant it the ZIA/ZPA roles for what this app manages.
        </p>
        <p>
          Copy the <strong>Client ID</strong> and <strong>Client Secret</strong>. One OneAPI token
          works for both ZIA and ZPA.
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
            <strong>Endpoint</strong> — your <strong>Zidentity vanity domain</strong> (the tenant
            subdomain, e.g. <code>acme</code>)
          </li>
          <li>
            <strong>Client ID</strong> — the API client's <code>Client ID</code>
          </li>
          <li>
            <strong>Client secret</strong> — the API client's <code>Client Secret</code>
          </li>
        </ul>
        <p>
          The app exchanges these for a bearer token at{' '}
          <code>https://&lt;vanity&gt;.zslogin.net/oauth2/v1/token</code>. Saving the connection also
          registers the Zscaler tenant as a deploy target (type <code>zscaler-tenant</code>).
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Cloud and ZPA Customer ID',
    content: (
      <p>
        Leave <strong>Cloud</strong> blank for commercial production (<code>api.zsapi.net</code>); set{' '}
        <code>gov</code>/<code>govus</code> for government clouds. To manage <strong>ZPA</strong>{' '}
        configuration, set the <strong>ZPA Customer ID</strong> app setting (from the ZPA Admin Portal
        under Configuration &amp; Control &gt; Public API &gt; API Keys). ZIA-only deployments can leave
        it blank.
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

/** Zscaler — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
