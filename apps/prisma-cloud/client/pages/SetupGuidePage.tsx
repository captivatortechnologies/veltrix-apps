import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an access key in Prisma Cloud',
    content: (
      <p>
        In the Prisma Cloud console, go to <strong>Settings &gt; Access Control &gt; Access Keys</strong>{' '}
        and create an access key (ideally for a service account with a role that can manage compliance
        standards). Copy the <strong>Access Key ID</strong> and <strong>Secret Key</strong>.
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
            <strong>Endpoint</strong> — informational only (e.g. <code>https://api.prismacloud.io</code>
            ); the tenant API URL the app calls is set in the app's <strong>API URL</strong> setting
          </li>
          <li>
            <strong>Access Key ID</strong> — the Access Key ID
          </li>
          <li>
            <strong>Secret Key</strong> — the Secret Key
          </li>
        </ul>
        <p>
          The app logs in (<code>POST /login</code>) to obtain a short-lived JWT and sends it as the{' '}
          <code>x-redlock-auth</code> header, re-logging in automatically when it expires. Saving the
          connection also registers the <code>prisma-cloud</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the API URL',
    content: (
      <p>
        Set the app's <strong>API URL</strong> setting to your tenant's API host (e.g.{' '}
        <code>https://api.prismacloud.io</code>; regions differ — <code>api2</code>,{' '}
        <code>api.eu</code>, etc.). Then <strong>Test</strong> the connection on the{' '}
        <strong>Connections</strong> page.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it. Custom compliance standards
        are matched by name; built-in standards are never modified.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Prisma Cloud — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
