import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const SETTINGS = ['verify_ssl', 'request_timeout_seconds', 'max_retries']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an automation API token in Splunk SOAR',
    content: (
      <p>
        In the SOAR console, create (or reuse) an <strong>automation user</strong> and copy its{' '}
        <strong>automation API token</strong> from <strong>User Settings &gt; API Access</strong> (the
        token acts as the <code>ph-auth-token</code> header on every REST call).
      </p>
    ),
    action: { label: 'Open Splunk SOAR docs', href: 'https://docs.splunk.com/Documentation/SOAR' },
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
            <strong>Endpoint</strong> — your Splunk SOAR base URL (for example{' '}
            <code>https://soar.example.com</code>). SOAR serves its REST API over HTTPS on the web
            port — leave the port at <code>443</code> unless your deployment uses a custom one.
          </li>
          <li>
            <strong>Automation token</strong> — the automation API token. If your instance only
            allows Basic auth, use the <strong>Username</strong> and <strong>Password</strong> fields
            instead.
          </li>
        </ul>
        <p>
          Saving the connection also registers the SOAR instance as a deploy target (type{' '}
          <code>soar-instance</code>).
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Create a <strong>SOAR Connection</strong> configuration in the Configuration Canvas (name
          and describe it) and run it through the pipeline. Deploy verifies reachability (
          <code>GET /rest/version</code>); health check and drift detection keep confirming the
          platform can reach SOAR. Tune behaviour with the app settings:
        </p>
        <div>
          {SETTINGS.map((setting) => (
            <Badge key={setting} variant="primary" size="sm">
              {setting}
            </Badge>
          ))}
        </div>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Splunk SOAR — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
