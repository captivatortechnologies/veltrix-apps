import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in SentinelOne',
    content: (
      <>
        <p>
          In the SentinelOne console, go to <strong>Settings &gt; Users</strong> and create a{' '}
          <strong>service user</strong> (or generate an API token for a user) scoped at the level this
          app manages. The token inherits that user's role and scope.
        </p>
        <p>
          Copy the API token — it is sent as <code>Authorization: ApiToken …</code>.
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
            <strong>Endpoint</strong> — your management console URL (e.g.{' '}
            <code>acme.sentinelone.net</code> or <code>usea1-partners.sentinelone.net</code>)
          </li>
          <li>
            <strong>API token</strong> — the SentinelOne API token
          </li>
        </ul>
        <p>
          Saving the connection also registers the console as a <code>sentinelone-console</code> deploy
          target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the scope',
    content: (
      <p>
        Set the <strong>Scope</strong> app setting (<code>global</code>, <code>account</code>,{' '}
        <code>site</code> or <code>group</code>) and the <strong>Scope ID</strong> (the matching
        account/site/group id — not needed for <code>global</code>). Collections are filtered to this
        scope; the agent policy is read and written at this scope.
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

/** SentinelOne — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
