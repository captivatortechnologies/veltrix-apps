import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Request an API token from Recorded Future',
    content: (
      <p>
        Request a Recorded Future <strong>API token</strong> from the support portal
        (<strong>support.recordedfuture.com → Requesting API Tokens</strong>), scoped to the
        <strong> List API</strong> so it can create and manage Watch Lists.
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
            <strong>Endpoint</strong> — the Recorded Future API host; the default is{' '}
            <code>api.recordedfuture.com</code> (override only for a regional / dedicated cloud)
          </li>
          <li>
            <strong>API token</strong> — the token you requested. Recorded Future sends the token
            verbatim in the <code>X-RFToken</code> request header (no username needed).
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the token authenticates against the List API (POST{' '}
          <code>/list/search</code>). Saving the connection also registers the Recorded Future cloud as
          a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Recorded Future{' '}
        <strong>Watch Lists</strong> configuration type, author your lists (name, type and member
        entities), and deploy through the pipeline. Deploy creates the list if needed and adds its
        entities; drift detection and rollback are handled per list.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Recorded Future — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
