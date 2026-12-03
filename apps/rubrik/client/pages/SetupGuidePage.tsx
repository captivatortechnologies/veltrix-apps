import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service account in Rubrik',
    content: (
      <>
        <p>
          In the Rubrik cluster, go to{' '}
          <strong>Settings &gt; Users &amp; Roles &gt; Service Accounts</strong> and create a service
          account. Rubrik shows the <strong>service account id</strong> and its <strong>secret</strong>{' '}
          once — copy both.
        </p>
        <p>Grant the service account a role that can manage what this app configures.</p>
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
            <strong>Endpoint</strong> — the cluster HTTPS address (e.g.{' '}
            <code>https://rubrik.example.com</code>)
          </li>
          <li>
            <strong>Service account ID</strong> — the Rubrik <em>service account id</em>
          </li>
          <li>
            <strong>Secret</strong> — the Rubrik <em>secret</em>
          </li>
        </ul>
        <p>
          The app exchanges these for a session token at{' '}
          <code>POST /api/v1/service_account/session</code> and then calls the CDM API with{' '}
          <code>Authorization: Bearer &lt;token&gt;</code>. Saving the connection also registers the
          cluster as a <code>rubrik-cluster</code> deploy target for the SLA Domains config type. Use
          the per-row test to confirm the session opens and the cluster answers.
        </p>
        <p>
          Rubrik clusters commonly ship a self-signed certificate — TLS verification is off by default
          and can be enforced in the app settings.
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
        Author an SLA Domain in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection and rollback are handled per configuration type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Rubrik — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
