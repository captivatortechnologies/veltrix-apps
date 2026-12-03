import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const PERMISSIONS = ['Grant read information', 'Grant read/write resources']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Protect an Admin API application in Duo',
    content: (
      <>
        <p>
          In the Duo Admin Panel, go to <strong>Applications</strong> and protect an{' '}
          <strong>Admin API</strong> application. From its details, copy the{' '}
          <strong>Integration key</strong>, <strong>Secret key</strong> and{' '}
          <strong>API hostname</strong> (<code>api-XXXXXXXX.duosecurity.com</code>).
        </p>
        <p>Grant the integration these permissions:</p>
        <div>
          {PERMISSIONS.map((p) => (
            <Badge key={p} variant="primary" size="sm">
              {p}
            </Badge>
          ))}
        </div>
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
            <strong>Endpoint</strong> — informational only (<code>api-XXXXXXXX.duosecurity.com</code>);
            the API hostname the app calls is the <strong>API Host</strong> app setting in the next step
          </li>
          <li>
            <strong>Integration key</strong> (the username) — the Integration key
          </li>
          <li>
            <strong>Secret key</strong> — the Secret key
          </li>
        </ul>
        <p>
          The app signs every request with an HMAC-SHA1 signature derived from the secret key — the
          secret key itself is never sent. Saving the connection also registers a{' '}
          <code>cisco-duo</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the API Host',
    content: (
      <p>
        Set the app's <strong>API Host</strong> setting to the API hostname. Then go back to the{' '}
        <strong>Connections</strong> page and use <strong>Test</strong> to verify the signed request
        against Duo's <code>/check</code> endpoint.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Groups
        are matched by name and the Duo <code>group_id</code> is stored after deploy so a rename updates
        the same group.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cisco Duo — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
