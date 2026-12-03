import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API Token in F5 Distributed Cloud',
    content: (
      <>
        <p>
          In the F5 Distributed Cloud Console, go to{' '}
          <strong>Administration &gt; Personal Management &gt; Credentials</strong>, click{' '}
          <strong>Add Credentials</strong>, and choose API Credential Type <strong>API Token</strong>.
        </p>
        <p>
          Grant the credential's owning user a role covering the object types this app manages (e.g.{' '}
          <strong>ves-io-admin-role</strong>, or a narrower custom RBAC role). Copy the generated{' '}
          <strong>API Token</strong> - it is shown once.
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
            <strong>Endpoint</strong> - your tenant's <strong>Console hostname</strong> (e.g.{' '}
            <code>acmecorp.console.ves.volterra.io</code>, shown in the browser address bar when logged
            into the F5 XC Console)
          </li>
          <li>
            <strong>API Token</strong> - the F5 XC API Token value. No username is needed.
          </li>
        </ul>
        <p>
          An API Token is a single bearer secret (no separate username) - the app sends it as{' '}
          <code>Authorization: APIToken &lt;token&gt;</code> on every request. Saving the connection
          also registers the <code>f5xc-namespace</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the F5 XC Namespace',
    content: (
      <p>
        Set the app's <strong>F5 XC Namespace</strong> setting to the namespace this connection manages
        (defaults to <code>default</code>) - a namespace is a tenant-internal partition, and this app
        manages exactly one namespace per connection.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Objects
        that reference each other by name (an HTTP Load Balancer's App Firewall, an Origin Pool's
        Health Check) are resolved live from your connected namespace via a picker.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** F5 Distributed Cloud - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
