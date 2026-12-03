import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Install the REST API package on pfSense',
    content: (
      <>
        <p>
          <strong>pfSense CE and Plus do not ship a REST API.</strong> This app talks to the
          widely-used, independently maintained third-party package{' '}
          <strong>pfSense-pkg-RESTAPI</strong> (formerly known as{' '}
          <code>jaredhendrickson13/pfsense-api</code>) — a real, separate install step on the firewall,
          not something already running.
        </p>
        <p>
          On the firewall's webConfigurator, go to <strong>System &gt; Package Manager &gt; Available
          Packages</strong>, search for <strong>&quot;RESTAPI&quot;</strong> and install it. (It can
          also be installed from the shell with <code>pkg-static add</code> against a release asset —
          see{' '}
          <a href="https://pfrest.org/" target="_blank" rel="noreferrer">
            pfrest.org
          </a>{' '}
          for current instructions.)
        </p>
        <p>
          Until the package is installed, every request this app makes will fail with an HTTP 404 —
          that is the signal to come back and finish this step.
        </p>
      </>
    ),
  },
  {
    title: 'Choose an auth method in pfSense',
    content: (
      <>
        <p>The REST API package supports two credential-friendly auth methods, either works:</p>
        <ul>
          <li>
            <strong>API key</strong> (recommended) — in the webConfigurator, go to{' '}
            <strong>System &gt; REST API &gt; Keys</strong> and generate a key. It carries the
            privileges of the user that generated it.
          </li>
          <li>
            <strong>Username + password</strong> — a LOCAL webConfigurator administrator account (LDAP
            and RADIUS-backed accounts are not supported for this). This app mints a short-lived JWT
            (default 1 hour) from that username/password on every deploy — no manual token management
            needed.
          </li>
        </ul>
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
            <strong>Endpoint</strong> — the firewall's hostname and HTTPS port (default 443 — the REST
            API package shares the webConfigurator's listener), e.g. <code>fw.example.com</code> or{' '}
            <code>fw.example.com:8443</code>
          </li>
          <li>
            <strong>API key</strong> — the key you generated, if you chose the API key method. No
            username is required.
          </li>
          <li>
            <strong>webConfigurator username</strong> and <strong>Password</strong> — the local
            administrator account and its password, if you chose username + password
          </li>
        </ul>
        <p>
          Saving the connection also registers the <code>pfsense</code> deploy target used by the
          pipeline.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Decide on TLS verification',
    content: (
      <p>
        pfSense ships a <strong>self-signed certificate</strong> on the webConfigurator by default —
        TLS verification is off unless you turn on the app's{' '}
        <strong>&quot;Verify TLS certificate&quot;</strong> setting (do so once a CA-signed
        certificate is installed).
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

/** pfSense — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
