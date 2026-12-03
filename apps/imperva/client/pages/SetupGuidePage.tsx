import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Imperva',
    content: (
      <p>
        In the <strong>Imperva Cloud Security Console → Account → API Keys</strong>, create an API key.
        You get two values: an <strong>API ID</strong> and an <strong>API key</strong>. Grant it
        permission to manage site security (IncapRules).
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
            <strong>Endpoint</strong> — defaults to the Cloud WAF management API{' '}
            (<code>https://my.imperva.com/api/prov/v1</code>) — leave it blank to use the default, or set
            it to override the management host
          </li>
          <li>
            <strong>API ID</strong> — the API ID (the connection's username)
          </li>
          <li>
            <strong>API key</strong> — the API key (the connection's API token)
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the API is reachable and the credential authenticates (POST{' '}
          <code>/account</code>). Saving the connection also registers Imperva as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Imperva <strong>ACL Rules</strong>{' '}
        configuration type, and author your rules. Each rule targets a <strong>Site ID</strong> and
        carries a <strong>name</strong>, an <strong>action</strong> (block, alert or challenge), a{' '}
        <strong>filter</strong> (the ACL condition — e.g. <code>ClientIP == "203.0.113.7"</code>,{' '}
        <code>CountryCode == "CN"</code> or <code>Full-URL contains "/admin"</code>) and a{' '}
        <strong>state</strong>. Deploy through the pipeline — rules are upserted by name within the site,
        and drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Imperva Cloud WAF — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
