import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an automation key in MISP',
    content: (
      <p>
        In MISP, go to <strong>Administration → List Auth Keys</strong> and create (or reuse) an
        automation key for a user with the right permissions.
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
            <strong>Endpoint</strong> — your MISP host (its HTTPS address on 443), e.g.{' '}
            <code>misp.example.com</code>
          </li>
          <li>
            <strong>Automation key</strong> — the automation key. MISP authenticates with the key alone —
            no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify MISP is reachable and the key authenticates (GET{' '}
          <code>/servers/getVersion</code>). Saving the connection also registers the MISP core as a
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
        Open the <strong>Configuration Canvas</strong>, pick the MISP <strong>Threat Feeds</strong>{' '}
        configuration type, author your feeds (name, provider, URL, source format, enabled), and deploy
        through the pipeline. Drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** MISP — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
