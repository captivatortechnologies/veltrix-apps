import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an API key in Twingate',
    content: (
      <p>
        In the Twingate Admin Console, go to <strong>Settings &gt; API</strong> and select{' '}
        <strong>Generate Token</strong>. Twingate shows the generated key once — copy it. It is sent as
        the <code>X-API-KEY</code> header on every request; there is no token exchange or expiry to
        manage.
      </p>
    ),
  },
  {
    title: 'Create the Remote Network and Groups in Twingate',
    content: (
      <p>
        Before deploying Resources, create the <strong>Remote Network</strong> (and at least one online{' '}
        <strong>Connector</strong>) it belongs to, and any <strong>Groups</strong> you plan to grant
        access to, directly in Twingate. The Resources config type resolves both by name at deploy time
        — it does not create Remote Networks, Connectors or Groups.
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
            <strong>Endpoint</strong> — your Twingate network name (e.g. <code>acme</code> or{' '}
            <code>acme.twingate.com</code>)
          </li>
          <li>
            <strong>API token</strong> — the generated key
          </li>
        </ul>
        <p>
          Saving the connection also registers the Twingate network as the deploy target the Resources
          config type targets.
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
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Twingate — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
