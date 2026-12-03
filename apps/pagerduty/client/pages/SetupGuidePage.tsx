import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a REST API key in PagerDuty',
    content: (
      <>
        <p>
          In the PagerDuty web app, go to <strong>Integrations &gt; API Access Keys</strong> and
          create a <strong>REST API key</strong>. A read/write key is required to create and edit
          escalation policies (a read-only key can only run health checks and drift detection).
        </p>
        <p>
          Keys are account-scoped. Prefer a dedicated key for Veltrix so it can be rotated or
          revoked independently.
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
            <strong>Endpoint</strong> — only a human-readable label for your PagerDuty account (e.g.
            your account subdomain, <code>acme.pagerduty.com</code>). The REST API base is fixed at{' '}
            <code>https://api.pagerduty.com</code>, so no host resolution is needed
          </li>
          <li>
            <strong>API key</strong> — the PagerDuty REST API key
          </li>
        </ul>
        <p>
          The app sends the key as <code>Authorization: Token token=&lt;key&gt;</code> with{' '}
          <code>Accept: application/vnd.pagerduty+json;version=2</code> to{' '}
          <code>https://api.pagerduty.com</code>. Saving the connection also registers your PagerDuty
          account as the <strong>pagerduty-account</strong> deploy target.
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
        Author an <strong>Escalation Policies</strong> configuration in the Configuration
        Canvas: give each policy a name, an optional loop count, and its escalation rules (delay
        plus user / schedule targets). Deploy it through the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** PagerDuty — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
