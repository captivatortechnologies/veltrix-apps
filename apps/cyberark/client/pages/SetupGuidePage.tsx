import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Provision a manager account in CyberArk',
    content: (
      <p>
        In CyberArk, provision a dedicated <strong>manager / service account</strong> whose Vault
        authorizations are scoped to what this app manages. It authenticates through the PVWA{' '}
        <strong>logon flow</strong> (username + password).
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
        <p>
          On the Connections page, add a connection using the Username / Password auth method, with:
        </p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your PVWA web server host (e.g. <code>pvwa.example.com</code>).
            The app targets <code>https://&lt;host&gt;/PasswordVault/API</code>.
          </li>
          <li>
            <strong>Username</strong> — the manager account username
          </li>
          <li>
            <strong>Password</strong> — the manager account password
          </li>
        </ul>
        <p>
          The app calls <code>POST /PasswordVault/API/auth/&lt;method&gt;/Logon</code>, then sends the
          returned session token as the <code>Authorization</code> header.
        </p>
        <p>
          PVWA is served over HTTPS and often presents an internal certificate — the platform host
          must trust the PVWA certificate. Saving the connection also registers the PVWA as a{' '}
          <code>cyberark-pvwa</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the logon method',
    content: (
      <p>
        Set the logon method (<strong>CyberArk</strong>, <strong>LDAP</strong> or{' '}
        <strong>RADIUS</strong>) in the app settings.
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

/** CyberArk Privileged Access Manager — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
