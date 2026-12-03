import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * HackerOne — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages HackerOne program <strong>Structured Scopes</strong> as code — the assets in scope for a
        bug-bounty / vulnerability-disclosure program (asset type, identifier, bounty and submission
        eligibility, max severity and tester instruction). Author a scope in the Configuration Canvas and
        deploy it through the pipeline — validate, deploy, health check, drift detection and rollback are
        handled per configuration type. Scopes are applied over the HackerOne API
        (<code>https://api.hackerone.com/v1</code>, HTTP Basic auth, JSON:API).
      </p>
      <p>
        Each scope names its target <strong>program by handle</strong>; the handle is resolved to its program
        id via <code>GET /me/programs</code>, and the asset is upserted by identifier within that program.
      </p>
    </AppOverview>
  )
}
