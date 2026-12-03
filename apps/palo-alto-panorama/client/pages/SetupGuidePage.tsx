import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate a PAN-OS API key on Panorama',
    content: (
      <>
        <p>
          Generate a PAN-OS API key for a dedicated admin account whose role is scoped to what this
          app manages:
        </p>
        <pre>
          <code>curl -k -X POST 'https://&lt;panorama&gt;/api/?type=keygen' -d 'user=&lt;u&gt;&amp;password=&lt;p&gt;'</code>
        </pre>
        <p>
          The response contains a long-lived <code>&lt;key&gt;</code> — that key is what the connection
          authenticates with.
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
            <strong>Endpoint</strong> — your Panorama management host (e.g.{' '}
            <code>panorama.example.com</code>). HTTPS is always used; Panorama's management certificate
            (often self-signed) must be trusted by the platform host
          </li>
          <li>
            <strong>API key</strong> — the generated PAN-OS API key. No username is required.
          </li>
        </ul>
        <p>
          The app sends the key as <code>X-PAN-KEY: &lt;key&gt;</code> on every REST call to{' '}
          <code>https://&lt;panorama&gt;/restapi/&lt;version&gt;</code>. Saving the connection
          also registers the <strong>panorama</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Review the app settings',
    content: (
      <ul>
        <li>
          <strong>device_group</strong> — the target device group, or <code>shared</code> (default)
        </li>
        <li>
          <strong>rest_api_version</strong> — <code>v11.0</code> by default (PAN-OS 11.1 also serves
          v11.0)
        </li>
        <li>
          <strong>auto_commit</strong> — when on, deploy commits the candidate to Panorama and polls
          the job
        </li>
      </ul>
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

/** Palo Alto Panorama — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
