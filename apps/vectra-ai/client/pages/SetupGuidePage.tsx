import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Vectra',
    content: (
      <p>
        In Vectra, sign in with a <strong>local account</strong>, open <strong>My Profile</strong> and
        create an <strong>API Token</strong> (only local accounts can mint tokens; the token inherits
        that account's permissions).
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
            <strong>Endpoint</strong> — your Vectra brain (its HTTPS address on 443, e.g.{' '}
            <code>mytenant.vectra.ai</code>)
          </li>
          <li>
            <strong>API token</strong> — the Vectra API token. Vectra authenticates with the token alone
            — sent as <code>Authorization: Token &lt;token&gt;</code>, no username required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Vectra is reachable and the token authenticates (GET{' '}
          <code>/api/v2.5/rules</code>). Saving the connection also registers the Vectra brain as a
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
        Open the <strong>Configuration Canvas</strong>, pick the Vectra <strong>Triage Rules</strong>{' '}
        configuration type, author your rules (description, detection category and type, whitelist or
        triage category, host/network scope), and deploy through the pipeline. Drift detection and
        rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Vectra AI — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
