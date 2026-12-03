import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate a token in SonarQube',
    content: (
      <p>
        In SonarQube, go to <strong>My Account → Security</strong> and generate a token (a project- or
        global-analysis token with <strong>Administer Quality Gates</strong> permission).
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
            <strong>Endpoint</strong> — your SonarQube URL (e.g.{' '}
            <code>https://sonarqube.example.com</code> or <code>http://host:9000</code>)
          </li>
          <li>
            <strong>API token</strong> — the SonarQube token. SonarQube authenticates with the token
            alone — it is sent as HTTP Basic with the token as the username and no password; newer
            servers also accept it as a bearer token.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify SonarQube is reachable and the token authenticates (GET{' '}
          <code>/api/system/status</code> + <code>/api/authentication/validate</code>). Saving the
          connection also registers the SonarQube server as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the SonarQube{' '}
        <strong>Quality Gates</strong> configuration type, author your gates (name, default flag, and
        conditions such as <code>new_coverage LT 80</code>), and deploy through the pipeline. Drift
        detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** SonarQube — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
