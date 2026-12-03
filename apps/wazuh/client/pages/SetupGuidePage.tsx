import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API user in Wazuh',
    content: (
      <p>
        In Wazuh, create (or reuse) an API user for Veltrix with permission to manage the ruleset.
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
            <strong>Endpoint</strong> — your <strong>manager's API host</strong> (the Wazuh REST API on
            55000)
          </li>
          <li>
            <strong>API username</strong> — the Wazuh API user's username
          </li>
          <li>
            <strong>Password</strong> — the Wazuh API user's password
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the Wazuh API is reachable and the username and password
          authenticate (it exchanges the username/password for a bearer token). Saving the connection
          also registers the manager as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick a Wazuh configuration type (CDB Lists),
        author your items, and deploy through the pipeline. Drift detection and rollback are handled per
        type over the Wazuh REST API.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Wazuh — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
