import type { DriftContext, DriftResult } from '@veltrixsecops/app-sdk'
import { buildMimecastClient, readMimecastSettings, resolveMimecastCredential } from '../../lib/mimecast'
import { extractWebSecurityPolicySpecs } from './validate'
import { definitionEquals, policyId, readPolicy, savedPolicies } from './deploy'

type Diffs = DriftResult['diffs']

export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const settings = readMimecastSettings(ctx.settings)
  const cred = resolveMimecastCredential(ctx.credential, settings)
  if (!cred) return { hasDrift: false, diffs: [], checked: false }
  const client = buildMimecastClient(cred, settings)

  const specs = extractWebSecurityPolicySpecs(ctx.deployedConfig).filter(
    (s) => s.description && s.urls.length > 0,
  )
  const diffs: Diffs = []
  if (!specs.length) return { hasDrift: false, diffs, checked: false }
  try {
    const prior = await savedPolicies(ctx)
    for (const spec of specs) {
      const id = policyId(spec, prior)
      if (!id) throw Error('Missing web policy ID')
      const live = await readPolicy(client, id)
      if (live.description !== spec.description || !definitionEquals(live, spec)) {
        diffs.push({
          field: `${spec.description}.definition`,
          expected: 'declared urls/scope',
          actual: 'differs',
          severity: 'warning',
        })
      }
    }
  } catch {
    return { hasDrift: false, diffs: [], checked: false }
  }
  return { hasDrift: diffs.length > 0, diffs }
}
