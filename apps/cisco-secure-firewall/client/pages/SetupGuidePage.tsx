import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const DEPLOY_ORDER = ['Security Zones + Network/Port/URL Objects', 'Network/Port/URL Groups', 'Access Control Policies', 'Access Rules']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a dedicated user in FMC',
    content: (
      <>
        <p>
          Create a dedicated FMC user for this app with a role scoped to what it manages. An{' '}
          <strong>Access Admin</strong> or <strong>Network Admin</strong> role covers the objects and
          policies this app writes.
        </p>
        <p>
          This app authenticates the same way the FMC web UI's login form does - a plain username and
          password, no API key.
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
            <strong>Endpoint</strong> - your FMC management address (e.g. <code>fmc.example.com</code>)
          </li>
          <li>
            <strong>FMC Username</strong> - the FMC username
          </li>
          <li>
            <strong>Password</strong> - that user's password
          </li>
        </ul>
        <p>
          On first use the app logs in via <code>POST /api/fmc_platform/v1/auth/generatetoken</code> (the
          same call the FMC web UI's own login makes) and re-logs-in automatically if the session
          expires. Saving the connection also registers the FMC as an <code>fmc</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Multi-domain FMC only: set the Domain Name',
    content: (
      <p>
        If you manage more than one FMC domain, set the <strong>Domain Name</strong> app setting
        explicitly - otherwise the app uses the connecting user's own login domain.
      </p>
    ),
  },
  {
    title: 'Choose how changes reach managed firewalls',
    content: (
      <>
        <p>
          Writing configuration through this app only edits FMC's own configuration database. Pushing
          that configuration onto managed firewalls is a <strong>separate, one-shot activation step</strong>{' '}
          (the FMC analogue of a Panorama commit-and-push) - it is never modeled as a configuration
          type here, since it has no stable "current state" to declare or drift-check.
        </p>
        <p>
          Enable the <strong>Auto-deploy to devices</strong> app setting to have every successful
          deploy/rollback automatically trigger a deployment to devices with pending changes. Leave it
          off (the default) to deploy to devices yourself from the FMC UI once you are ready to
          activate a batch of changes.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author configurations in the Configuration Canvas and deploy them through the pipeline in
          this order, since later types reference objects the earlier ones create:
        </p>
        <ol>
          {DEPLOY_ORDER.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cisco Secure Firewall - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
