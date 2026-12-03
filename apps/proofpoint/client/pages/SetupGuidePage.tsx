import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Choose an admin account in Proofpoint Essentials',
    content: (
      <p>
        You need a Proofpoint Essentials <strong>Organization Admin</strong> or{' '}
        <strong>Channel Admin</strong> account that is <strong>not</strong> marked read-only. Its email
        and password authenticate every API call (sent as the <code>X-User</code> /{' '}
        <code>X-Password</code> headers).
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
        <p>On the Connections page, add a connection (Username &amp; password auth) with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Essentials stack host, e.g.{' '}
            <code>us1.proofpointessentials.com</code> (or <code>us2…us5</code> / <code>eu1</code>)
          </li>
          <li>
            <strong>Admin email</strong> — the admin's full email address
          </li>
          <li>
            <strong>Password</strong> — the admin account password
          </li>
        </ul>
        <p>
          Saving the connection also registers the Essentials stack as a <code>proofpoint</code> deploy
          target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the organization',
    content: (
      <p>
        Set the <strong>Organization (primary domain)</strong> app setting to the primary domain of the
        organization this configuration manages (e.g. <code>acme.com</code>). All domain and
        sender-list changes are applied to <code>/orgs/&lt;that-domain&gt;</code>.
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

/** Proofpoint Essentials — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
