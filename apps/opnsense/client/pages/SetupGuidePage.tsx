import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an API key in OPNsense',
    content: (
      <>
        <p>
          Generate an API key/secret pair for an OPNsense user: <strong>System &gt; Access &gt; Users</strong>{' '}
          &gt; open the user &gt; <strong>API keys</strong> &gt; <strong>+</strong>. OPNsense downloads a{' '}
          <code>.txt</code> file with the pair once — it cannot be retrieved again, only regenerated.
        </p>
        <p>
          The user needs Effective Privileges covering the Firewall: Aliases, Firewall: Settings and
          Firewall: NAT pages, matching whichever configuration types you use.
        </p>
      </>
    ),
  },
  {
    title: 'Check the OPNsense version',
    content: (
      <>
        <p>
          <strong>Firewall Rules</strong> and <strong>Source NAT</strong> require{' '}
          <strong>OPNsense 24.1 &quot;Savvy Shark&quot; (January 2024) or later</strong> — the Firewall
          Automation API they use shipped in core starting with that release (formerly a separate
          &quot;os-firewall&quot; plugin). On an older box every call to those two configuration types
          returns 404. Check your version under <strong>System &gt; Firmware &gt; Status</strong>.
        </p>
        <p>
          <strong>Firewall Aliases</strong> and <strong>Firewall Categories</strong> have no such
          requirement — both have shipped in core for years.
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
            <strong>Endpoint</strong> — the same address you reach the OPNsense GUI at (e.g.{' '}
            <code>opnsense.example.com</code>)
          </li>
          <li>
            <strong>API Key</strong> — the <strong>key</strong> of the pair
          </li>
          <li>
            <strong>API Secret</strong> — the <strong>secret</strong> of the pair. With the password
            method, enter it in the <strong>Password</strong> field instead — both work the same way
            here.
          </li>
        </ul>
        <p>
          Saving the connection also registers the <strong>opnsense-firewall</strong> deploy target. All
          four configuration types share this one target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Leave TLS verification off for a self-signed certificate',
    content: (
      <p>
        OPNsense ships a self-signed certificate on its GUI/API by default — leave{' '}
        <strong>Verify TLS certificate</strong> off in the app settings until a CA-signed certificate is
        installed.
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

/** OPNsense — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>Stage &amp; apply</h2>
        <p>
          OPNsense's own model splits every change into two steps: <code>addItem</code>/<code>setItem</code>/
          <code>delItem</code> (aliases, categories) or <code>addRule</code>/<code>setRule</code>/
          <code>delRule</code> (rules, source NAT) only STAGE a create, update or delete into the pending
          configuration. Nothing reaches the running firewall until the matching apply call runs —{' '}
          <code>reconfigure</code> for aliases, <code>apply</code> for rules and source NAT. Categories have
          no apply step at all — they carry no live pf effect.
        </p>
        <p>
          Every deploy or rollback that touches at least one item calls its resource's apply step once, after
          every stage call, so the whole batch takes effect together.
        </p>
        <p>
          <strong>Source NAT only:</strong> manually-declared rules take effect on the wire only when{' '}
          <strong>Firewall &gt; NAT &gt; Outbound</strong> mode is Hybrid or Manual. In the default Automatic
          mode, rules stage and apply successfully but do nothing — this app warns about it in the deploy
          result and in the health check rather than changing the mode for you.
        </p>
      </section>
    </SetupGuide>
  )
}
