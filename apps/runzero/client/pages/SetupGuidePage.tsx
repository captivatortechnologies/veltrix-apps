import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an Organization API key in runZero',
    content: (
      <p>
        In the runZero console, go to <strong>Account → API keys</strong> and create (or reuse) an{' '}
        <strong>Organization API key</strong> (OT… prefix) for the target organization. An Organization
        key carries its org id in the token, so no organization has to be selected separately.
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
            <strong>Endpoint</strong> — the runZero console; leave it as{' '}
            <code>console.runzero.com</code> for the hosted platform
          </li>
          <li>
            <strong>API key</strong> — the Organization API key. runZero authenticates with the key
            alone (Bearer) — no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify runZero is reachable and the key authenticates (GET{' '}
          <code>/org/sites</code>). Saving the connection also registers the organization as a deploy
          target.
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
        Open the <strong>Configuration Canvas</strong>, pick the runZero <strong>Sites</strong>{' '}
        configuration type, author your sites (name, description, and the default scan scope as
        subnets/CIDRs), and deploy through the pipeline. Sites are upserted by name; drift detection
        and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** runZero — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
