import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const COMPONENT_TYPE = 'splunk-cloud-stack'
const ACS_DOCS_URL = 'https://docs.splunk.com/Documentation/SplunkCloud/latest/Config/ACSIntro'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an environment',
    content: (
      <p>
        Every access server, connection and deployment belongs to an environment, such as Production.
        Create one if your organization has none yet.
      </p>
    ),
    action: { label: 'Open Environments', href: '/environments' },
    completes: 'environment',
  },
  {
    title: 'Create an ACS token and add it as a connection',
    content: (
      <>
        <ol>
          <li>
            Sign in to Splunk Web as a user with the <code>sc_admin</code> role.
          </li>
          <li>
            Go to <strong>Settings &gt; Tokens</strong> and create a new authentication token (JWT).
          </li>
          <li>
            On the Connections page, add a connection and paste the token into its{' '}
            <strong>API token</strong> field.
          </li>
        </ol>
        <p>
          Tokens expire — rotate them before expiry or health checks will start failing with
          authentication errors. For automated rotation, ACS itself exposes a{' '}
          <code>/adminconfig/v2/tokens</code> endpoint.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
  },
  {
    title: 'Register your stack as an access server',
    content: (
      <p>
        On the Access Servers page, add your stack with the type <code>{COMPONENT_TYPE}</code> and
        select the connection from the previous step. Set its hostname to your stack name — either
        the bare name (<code>mystack</code>) or the full domain (
        <code>mystack.splunkcloud.com</code>); the app derives the ACS stack name automatically. Your
        stack name is the subdomain you use to reach Splunk Web.
      </p>
    ),
    action: { label: 'Open Access Servers', page: '/access-servers' },
    completes: 'connection',
  },
  {
    title: 'Check the app settings',
    content: (
      <p>
        The default ACS base URL is <code>https://admin.splunk.com</code>. FedRAMP Moderate (IL2)
        stacks must use <code>https://admin.splunkcloudgc.com</code> instead. Set your Splunk Cloud
        Experience (Victoria or Classic) to match your stack — all configuration types in this app
        work on both.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Create a configuration in the Configuration Canvas and run it through the pipeline.
          Deployments are asynchronous on the Splunk side — new indexes and HEC tokens can take a few
          minutes to finish provisioning.
        </p>
        <p>
          The ACS API is rate limited to 600 requests per 10 minutes per stack. Very large
          configurations may approach this limit during deployment. See the{' '}
          <a href={ACS_DOCS_URL} target="_blank" rel="noreferrer">
            ACS API reference
          </a>
          .
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Splunk Cloud Platform — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
