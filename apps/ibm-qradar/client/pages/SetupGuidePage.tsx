import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const ELEMENT_TYPES = ['ALN', 'ALNIC', 'IP', 'NUM', 'PORT', 'DATE']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an authorized service in QRadar',
    content: (
      <p>
        In QRadar, go to <strong>Admin &gt; Authorized Services</strong> and create a service with a role
        that has <strong>reference-data (admin)</strong> permission. Copy its <strong>token</strong>.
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
            <strong>Endpoint</strong> — informational only (e.g. <code>qradar.example.com</code>); the
            console host and API version the app uses are set in the app's settings, in the next step
          </li>
          <li>
            <strong>Authorized-service token (SEC)</strong> — the authorized-service token. No username
            is required.
          </li>
        </ul>
        <p>
          The app sends the token in the <code>SEC</code> header on every request, along with a{' '}
          <code>Version</code> header pinning the API version. Saving the connection also registers the{' '}
          <strong>ibm-qradar</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the console host and API version',
    content: (
      <>
        <p>Set the app's settings:</p>
        <ul>
          <li>
            <strong>Console Host</strong> → your QRadar console (e.g. <code>qradar.example.com</code>).
            It must present a certificate the platform trusts.
          </li>
          <li>
            <strong>API Version</strong> → the QRadar API version to pin (default <code>20.0</code>;
            lower it for older appliances).
          </li>
        </ul>
        <p>
          Then, on the <strong>Connections</strong> page, <strong>Test</strong> the connection.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author a configuration in the Configuration Canvas and deploy it — reference sets are matched
          by name and their values reconciled to exactly the declared list; the element type is
          immutable.
        </p>
        <p>Reference sets of these element types are supported:</p>
        <div>
          {ELEMENT_TYPES.map((t) => (
            <Badge key={t} variant="primary" size="sm">
              {t}
            </Badge>
          ))}
        </div>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** IBM QRadar — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
