import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Cortex XSOAR',
    content: (
      <>
        <p>
          In Cortex XSOAR, go to <strong>Settings &gt; Integrations &gt; API Keys</strong> and create
          a new API key, then copy it. It is sent in the <code>Authorization</code> header.
        </p>
        <p>
          For <strong>Cortex XSOAR 8</strong> / the Cortex platform, also copy the key's numeric{' '}
          <strong>API Key ID</strong> — it is sent as the <code>x-xdr-auth-id</code> header.
        </p>
      </>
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
            <strong>Endpoint</strong> — your XSOAR server URL (e.g.{' '}
            <code>https://xsoar.acme.com</code>). For <strong>Cortex XSOAR 8</strong>, use the Cortex
            API gateway host (e.g. <code>api-acme.xdr.us.paloaltonetworks.com</code>).
          </li>
          <li>
            <strong>API key</strong> — the key from step 1. No username is needed.
          </li>
        </ul>
        <p>Use Test on the connection to confirm it works.</p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Cortex XSOAR 8 only: set the API Key ID',
    content: (
      <p>
        In this app's settings, set <strong>API Key ID</strong> to the key's numeric id. The app then
        sends the <code>x-xdr-auth-id</code> header and routes requests through the{' '}
        <code>/xsoar</code> gateway path automatically. Leave it blank for Cortex XSOAR 6.x.
      </p>
    ),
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

/** Cortex XSOAR — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
