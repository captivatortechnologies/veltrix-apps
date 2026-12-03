import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a worker application in PingOne',
    content: (
      <>
        <p>
          In the PingOne admin console, go to <strong>Applications &gt; Applications</strong>, click{' '}
          <strong>+ Add Application</strong>, and choose <strong>Worker</strong>. Grant it a role
          scoped to what this app manages (e.g. <strong>Environment Admin</strong>, or a narrower
          custom admin role).
        </p>
        <p>
          Copy the worker application's <strong>Client ID</strong> and <strong>Client Secret</strong> -
          the secret is shown once.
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
            <strong>Endpoint</strong> - your PingOne <strong>Environment ID</strong> (find it under
            Environments &gt; your environment &gt; <strong>Properties</strong>)
          </li>
          <li>
            <strong>Worker Client ID</strong> - the worker application's Client ID
          </li>
          <li>
            <strong>Worker Client Secret</strong> - the worker application's Client Secret
          </li>
        </ul>
        <p>
          The app exchanges the Client ID and Client Secret for a short-lived access token via the
          OAuth2 <code>client_credentials</code> grant on every deploy. Saving the connection also
          registers the <strong>pingone-environment</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the PingOne Region',
    content: (
      <p>
        Set the app's <strong>PingOne Region</strong> setting to match your environment's
        data-residency region (North America / EU / Canada / Asia-Pacific / Australia / Singapore) - it
        does not auto-detect.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the
        pipeline. Note: PingOne protects some built-in objects (the default population, the
        built-in openid and PingOne API resources, worker applications) - the app never touches
        them.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Ping Identity - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
