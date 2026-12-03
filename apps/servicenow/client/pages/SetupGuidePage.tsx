import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an integration user in ServiceNow',
    content: (
      <p>
        In ServiceNow, create a dedicated <strong>integration user</strong> (User Administration →
        Users) with <strong>Web service access only</strong> and a role scoped to what this app
        manages. Writing business rules requires <code>admin</code> (or an equivalent role that can
        write <code>sys_script</code>).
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
        <p>On the Connections page, add a connection (Username / Password auth method) with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your instance address (e.g.{' '}
            <code>dev12345.service-now.com</code>)
          </li>
          <li>
            <strong>ServiceNow username</strong> — the integration user name
          </li>
          <li>
            <strong>Password</strong> — the integration user's password
          </li>
        </ul>
        <p>
          ServiceNow authenticates with HTTP Basic (OAuth 2.0 is a planned follow-up). Use{' '}
          <strong>Test</strong> to verify the instance is reachable and the username and password
          authenticate (GET <code>/api/now/table/sys_user?sysparm_limit=1</code>). Saving the
          connection also registers the instance as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the ServiceNow{' '}
        <strong>Business Rules</strong> configuration type, author your rules (name, table, when,
        triggers, condition and script), and deploy through the pipeline. Rules are upserted by their
        (name, table) identity; drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** ServiceNow — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
