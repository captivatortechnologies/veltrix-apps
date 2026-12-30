import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Choose how to connect to Okta',
    content: (
      <>
        <p>
          <strong>OAuth</strong> works when your administrator has registered Veltrix in Okta.
          Check that the app is assigned to you and have your verification method ready.
          A connection with only <code>okta.orgs.read</code> can verify the org.
          Deployments need extra permissions for the resources you manage.
        </p>
        <p>
          <strong>API token</strong> connections use the permissions of the Okta admin who created the token.
          Use a dedicated admin with only the permissions you need. Create a token under
          <strong> Security &gt; API &gt; Tokens</strong> and store it securely. Okta shows it once.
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
        <p>
          Choose the environment and enter your org domain, such as <code>dev-12345.okta.com</code>.
          Use the org domain without the Admin Console suffix.
        </p>
        <p>
          For <strong>Connect Okta (OAuth)</strong>, finish sign-in and review the permissions
          in the same browser. If Okta asks you to set up a security method, complete that
          step in Okta. To renew read-only access after expiry, use the same name, environment and org.
        </p>
        <p>
          For <strong>Add connection</strong>, select API token (SSWS) and leave the username blank.
          Run <strong>Test</strong> and check the <strong>okta-org</strong> deployment target.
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
        Author a configuration in the Configuration Canvas and deploy it through the
        pipeline. Note: Okta requires some objects (group rules) to be deactivated before they
        can be changed, and it protects built-in objects (default policies, the Everyone group,
        system network zones) — the app handles both.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Okta — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
