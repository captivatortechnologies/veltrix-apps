import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const BUILTIN_DIMENSIONS = ['role', 'app', 'env', 'loc']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in the Illumio PCE',
    content: (
      <p>
        In the PCE, create an <strong>API key</strong> (Settings → API Keys for a service account, or a
        Personal API Key) with read/write scope on <strong>labels, security policy (rulesets, IP lists,
        services, label groups, virtual services, enforcement boundaries) and workloads (pairing
        profiles)</strong>. Note its key (e.g. <code>api_145a5c788e2ba897c</code>) and secret — the secret
        is shown only once.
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
            <strong>Endpoint</strong> — informational only (e.g. <code>pce.example.com</code>); the PCE
            host, port and organization ID the app uses are set in the app's settings, in the next step
          </li>
          <li>
            <strong>API key username</strong> — the API key (e.g. <code>api_145a5c788e2ba897c</code>)
          </li>
          <li>
            <strong>API key secret</strong> — the key's secret
          </li>
        </ul>
        <p>
          The app sends these as an HTTP Basic <code>Authorization</code> header on every request — the
          same auth the Illumio Python SDK and Terraform provider use. Saving the connection also
          registers the <strong>illumio-pce</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the PCE settings',
    content: (
      <>
        <p>Set the app's settings:</p>
        <ul>
          <li>
            <strong>PCE host</strong> → the PCE hostname, no scheme (e.g. <code>pce.example.com</code>)
          </li>
          <li>
            <strong>PCE port</strong> → the HTTPS API port (default <code>8443</code>; some deployments
            use <code>443</code> — check with your PCE administrator)
          </li>
          <li>
            <strong>Organization ID</strong> → the org this app manages (default <code>1</code> for a
            single-org PCE)
          </li>
          <li>
            <strong>Verify TLS certificate</strong> → off by default (on-premises PCEs commonly ship a
            self-signed or internal-CA certificate); turn on once the PCE presents a certificate this
            platform trusts
          </li>
        </ul>
        <p>
          Then, on the <strong>Connections</strong> page, use <strong>Test</strong> on the connection to
          verify the PCE settings and API key with a single authenticated call.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author a configuration in the Configuration Canvas and deploy it through the pipeline. Labels
          are matched by their <strong>(key, value)</strong> pair; every other type is matched by{' '}
          <strong>name</strong>. Security-policy types (IP Lists, Services, Label Groups, Virtual Services,
          Rulesets, Enforcement Boundaries) are drafted then automatically <strong>provisioned</strong>{' '}
          into the active policy in the same deploy — Pairing Profiles take effect immediately instead. Create
          the labels, IP lists and services a ruleset, boundary, label group or virtual service references
          first: every name reference is resolved to the PCE's internal id and <strong>fails closed</strong>{' '}
          (nothing is applied) if any is missing.
        </p>
        <p>Illumio labels are key/value pairs under these dimensions:</p>
        <div>
          {BUILTIN_DIMENSIONS.map((d) => (
            <Badge key={d} variant="primary" size="sm">
              {d}
            </Badge>
          ))}
          <Badge variant="secondary" size="sm">
            custom dimension
          </Badge>
        </div>
        <p>
          A custom dimension (beyond the four built-ins) must already exist in the PCE — this app does not
          yet manage label dimensions.
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Illumio — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
