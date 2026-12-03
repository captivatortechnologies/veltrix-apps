import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Copy an API token in Sysdig Secure',
    content: (
      <p>
        In Sysdig Secure, open the user menu → <strong>Settings → Sysdig Secure API</strong> (or use a
        team-based / global service account) and copy the <strong>API token</strong>.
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
            <strong>Endpoint</strong> — your Sysdig <strong>region base URL</strong> — the address of
            your Sysdig console, e.g. <code>https://us2.app.sysdig.com</code> (US-East default is{' '}
            <code>https://secure.sysdig.com</code>)
          </li>
          <li>
            <strong>API token</strong> — the Sysdig Secure API token. Sysdig authenticates with the token
            alone (sent as <code>Authorization: Bearer &lt;token&gt;</code>) — no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Sysdig is reachable and the token authenticates (GET{' '}
          <code>/api/secure/rules/groups</code>). Saving the connection also registers a Sysdig Secure
          deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Sysdig <strong>Falco Rules</strong>{' '}
        configuration type, author your rules (name, condition, output, priority, source), and deploy
        through the pipeline. Drift detection and rollback are handled per type. Turning a rule{' '}
        <em>off</em> removes it from the custom rule library (Sysdig has no per-rule disable).
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Sysdig Secure — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
