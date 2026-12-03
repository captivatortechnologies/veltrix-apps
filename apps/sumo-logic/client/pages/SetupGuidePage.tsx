import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an access key in Sumo Logic',
    content: (
      <p>
        In Sumo Logic, go to <strong>Manage → Security → Access Keys</strong> and create a new access key
        for a user (or service account) with the <strong>Manage Field Extraction Rules</strong> role
        capability. Copy the <strong>Access Key</strong> immediately — it is shown only once. Keep the{' '}
        <strong>Access ID</strong> alongside it.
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
            <strong>Endpoint</strong> — your Sumo Logic deployment endpoint (e.g.{' '}
            <code>api.us2.sumologic.com</code> — US1 is <code>api.sumologic.com</code>)
          </li>
          <li>
            <strong>Access ID</strong> — the access key's Access ID
          </li>
          <li>
            <strong>Access Key</strong> — the Access Key you copied
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Sumo Logic is reachable and the key authenticates (GET{' '}
          <code>/api/v1/extractionRules</code>). Saving the connection also registers the Sumo Logic org
          as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Sumo Logic{' '}
        <strong>Field Extraction Rules</strong> configuration type, author your rules (name, scope, parse
        expression, enabled), and deploy through the pipeline. Drift detection and rollback are handled
        per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Sumo Logic — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
