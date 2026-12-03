import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const PERMISSIONS = ['org.reputations: CREATE', 'org.reputations: READ', 'org.reputations: DELETE']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Carbon Black Cloud',
    content: (
      <>
        <p>
          In the Carbon Black Cloud console, go to <strong>Settings &gt; API Access</strong>. Create a{' '}
          <strong>Custom</strong> access level granting the reputation permission:
        </p>
        <div>
          {PERMISSIONS.map((p) => (
            <Badge key={p} variant="primary" size="sm">
              {p}
            </Badge>
          ))}
        </div>
        <p>
          Then create an API key with that access level. Copy the <strong>API ID</strong> and{' '}
          <strong>API Secret Key</strong>, and note your <strong>Org Key</strong> (Settings &gt;
          General).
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
            <strong>Endpoint</strong> — informational only (e.g.{' '}
            <code>https://defense.conferdeploy.net</code>); the region host the app calls is the{' '}
            <strong>Base URL</strong> app setting in the next step
          </li>
          <li>
            <strong>API ID</strong> (the username) — the API ID
          </li>
          <li>
            <strong>API Secret Key</strong> — the API Secret Key
          </li>
        </ul>
        <p>
          The app sends these as <code>X-Auth-Token: &lt;secret&gt;/&lt;id&gt;</code> (secret first) on
          every request. Saving the connection also registers a <code>carbon-black</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Base URL and Org Key',
    content: (
      <>
        <p>Set the app's settings:</p>
        <ul>
          <li>
            <strong>Base URL</strong> → your region host (e.g.{' '}
            <code>https://defense.conferdeploy.net</code>; EU/APAC orgs differ).
          </li>
          <li>
            <strong>Org Key</strong> → your organization key.
          </li>
        </ul>
        <p>
          Then go back to the <strong>Connections</strong> page and <strong>Test</strong> the
          connection.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it — reputation overrides are
        matched by their natural key (hash / certificate / path) and applied as delete + recreate, since
        Carbon Black has no update API.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Carbon Black Cloud — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
