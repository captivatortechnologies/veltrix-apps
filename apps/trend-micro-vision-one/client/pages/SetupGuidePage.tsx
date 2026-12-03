import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Trend Vision One',
    content: (
      <p>
        In the Trend Vision One console, go to <strong>Administration → API Keys</strong> and add an API
        key for a role with the right permissions (tokens expire one year after creation by default).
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
            <strong>Endpoint</strong> — your regional Vision One API host (e.g.{' '}
            <code>api.xdr.trendmicro.com</code> for the US, <code>api.eu.xdr.trendmicro.com</code> for
            Europe)
          </li>
          <li>
            <strong>API token</strong> — the Vision One API key. Vision One authenticates with the key
            alone — no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Vision One is reachable and the token authenticates (GET{' '}
          <code>/v3.0/threatintel/suspiciousObjects</code>). Saving the connection also registers the
          tenant as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Vision One{' '}
        <strong>Suspicious Objects</strong> configuration type, author your objects (type, value, scan
        action, risk level, expiration), and deploy through the pipeline. Drift detection and rollback
        are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Trend Micro Vision One — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
