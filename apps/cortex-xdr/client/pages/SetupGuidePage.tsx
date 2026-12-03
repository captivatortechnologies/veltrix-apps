import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Cortex XDR',
    content: (
      <>
        <p>
          In the Cortex XDR console, go to <strong>Settings → Configurations → API Keys</strong> and create
          a new key with the <strong>Standard</strong> security level, scoped to a role that can manage what
          this app deploys.
        </p>
        <p>
          Note the <strong>API Key ID</strong> (the integer next to the key) and copy the{' '}
          <strong>API Key</strong> value.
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
            <strong>Endpoint</strong> — your tenant API FQDN; use <strong>Copy URL</strong> next to the key
            in the Cortex XDR console (e.g. <code>api-yourtenant.xdr.us.paloaltonetworks.com</code>)
          </li>
          <li>
            <strong>API Key ID</strong> — the integer next to the key
          </li>
          <li>
            <strong>API Key</strong> — the API Key value
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the tenant is reachable and the key authenticates (POST{' '}
          <code>/public_api/v1/endpoints/get_endpoint_groups/</code>). Saving the connection also registers
          the Cortex XDR tenant as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Cortex XDR{' '}
        <strong>Threat Indicators (IOCs)</strong> configuration type, author your indicators (value, type,
        severity, reputation, reliability, comment), and deploy through the pipeline. Drift detection and
        rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cortex XDR — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
