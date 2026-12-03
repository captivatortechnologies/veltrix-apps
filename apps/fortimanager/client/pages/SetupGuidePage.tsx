import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const ADDRESS_TYPES = ['ipmask (IP / subnet)', 'iprange', 'fqdn', 'geography']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API administrator in FortiManager',
    content: (
      <p>
        In FortiManager, create (or reuse) an <strong>administrator</strong> with read/write access to
        the ADOM object database. A dedicated JSON-RPC user is recommended. Note its username and
        password.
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
            <strong>Endpoint</strong> — informational only (e.g. <code>fmg.example.com</code>); the
            FortiManager host and ADOM the app uses are set in the app's settings, in the next step
          </li>
          <li>
            <strong>Admin username</strong> — the FortiManager admin username
          </li>
          <li>
            <strong>Password</strong> — that admin's password
          </li>
        </ul>
        <p>
          The app logs in over JSON-RPC (<code>exec sys/login/user</code>) and reuses the session token
          for the rest of the deploy. Saving the connection also registers the{' '}
          <strong>fortimanager</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the host and ADOM',
    content: (
      <>
        <p>Set the app's settings:</p>
        <ul>
          <li>
            <strong>Host</strong> → the FortiManager hostname or URL (e.g.{' '}
            <code>fmg.example.com</code>). It must present a certificate the platform trusts.
          </li>
          <li>
            <strong>ADOM</strong> → the Administrative Domain to manage (default <code>root</code>).
          </li>
          <li>
            <strong>Workspace mode</strong> → enable if your ADOM uses workspace/workflow mode; the app
            then wraps deploys in a lock / commit / unlock transaction.
          </li>
        </ul>
        <p>
          Then, on the <strong>Connections</strong> page, use <strong>Test</strong> on the connection to
          verify the login and ADOM access.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author a configuration in the Configuration Canvas and deploy it through the pipeline.
          Addresses are matched by <strong>name</strong> (the FortiManager mkey) and upserted with{' '}
          <code>set</code>; reconcile only deletes addresses this app created.
        </p>
        <p>Firewall address objects of these kinds are supported:</p>
        <div>
          {ADDRESS_TYPES.map((t) => (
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

/** FortiManager — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
