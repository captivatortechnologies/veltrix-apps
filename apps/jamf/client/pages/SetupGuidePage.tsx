import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API-only account in Jamf Pro',
    content: (
      <>
        <p>
          In Jamf Pro, go to <strong>Settings &gt; System &gt; User Accounts &amp; Groups</strong> and
          create a new account with <strong>Access Level: Full Access</strong> (or scoped to a Site) and{' '}
          <strong>Privilege Set: Custom</strong>.
        </p>
        <p>
          Grant <strong>Read</strong>, <strong>Create</strong>, <strong>Update</strong> and{' '}
          <strong>Delete</strong> under <strong>Jamf Pro Server Objects &gt; Scripts</strong>,{' '}
          <strong>Categories</strong>, <strong>Smart Computer Groups</strong> and <strong>Policies</strong>{' '}
          (add <strong>Read</strong> on <strong>Packages</strong> too, if any policy deploys one — package
          binaries themselves are not managed by this app). Set the account type to{' '}
          <strong>API Only</strong> — it authenticates via username/password, exchanged for a short-lived
          Bearer token, and never signs in to the Jamf Pro console.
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
            <strong>Endpoint</strong> — your Jamf Pro server — e.g.{' '}
            <code>yourcompany.jamfcloud.com</code> for Jamf Cloud, or your on-prem FQDN. All requests go
            to <code>https://&lt;host&gt;/api</code>.
          </li>
          <li>
            <strong>Username</strong> — the API-only account's username
          </li>
          <li>
            <strong>Password</strong> — the API-only account's password
          </li>
        </ul>
        <p>
          For an on-prem install on a non-default HTTPS port (e.g. Tomcat on <code>:8443</code>), include
          the port in the endpoint — it is included in every request URL. Saving the connection also
          registers the <strong>jamf-pro-server</strong> deploy target.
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
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Jamf — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
