import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service account in Google Cloud',
    content: (
      <p>
        In Google Cloud, create (or reuse) a <strong>service account</strong> that is granted the Google
        SecOps / Chronicle API access for reference lists. Create a <strong>JSON key</strong> for it and
        download the key file — it contains the private key used to mint access tokens.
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
            <strong>Endpoint</strong> — informational only (e.g. <code>chronicle.googleapis.com</code>);
            the region, project id and instance id the app uses are set in the app's settings, in the
            next step
          </li>
          <li>
            <strong>Service-account JSON key</strong> — the entire service-account JSON key (paste the
            whole file). No username is required.
          </li>
        </ul>
        <p>
          The app builds and signs (RS256) a JWT with the key's private key and exchanges it for a
          short-lived Bearer token, refreshing it automatically. The key is stored encrypted at rest.
          Saving the connection also registers the <strong>google-secops</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the region, project and instance',
    content: (
      <>
        <p>Set the app's settings:</p>
        <ul>
          <li>
            <strong>Region</strong> → your SecOps region (e.g. <code>us</code>,{' '}
            <code>europe-west2</code>).
          </li>
          <li>
            <strong>Project ID</strong> → the Google Cloud project id.
          </li>
          <li>
            <strong>Instance ID</strong> → your SecOps customer/instance GUID.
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
      <p>
        Author a configuration in the Configuration Canvas and deploy it — reference lists are matched by
        their id and their entries reconciled to exactly the declared list. Note that reference lists
        cannot be deleted, only emptied.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Google Security Operations — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
