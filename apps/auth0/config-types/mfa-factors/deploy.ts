import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { resolveDomain, buildApiBase, fetchManagementToken, resolveClientCredentials, getJson, sendJson } from '../../lib/auth0Api'
import { readString } from '../../lib/fields'
import {
  POLICY_VALUES,
  GUARDIAN_FACTORS_PATH,
  GUARDIAN_POLICIES_PATH,
  indexFactors,
  policyToArray,
  readFactorFields,
  type Auth0GuardianFactor,
} from './_shared'

/**
 * Deploy Auth0 MFA (Guardian) over the Management API v2:
 *   PUT /guardian/policies          the declared policy's array form
 *   PUT /guardian/factors/{name}    { enabled } for declared factors only
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, connectivityProvider, canvas } = ctx
  const items = canvas.items ?? canvas.sections ?? []
  const item = items[0]
  if (!item) return { success: true, message: 'No MFA settings configured.', rollbackData: {} }

  const creds = resolveClientCredentials(credential)
  if (!creds) {
    return { success: false, message: 'Missing Client ID / Client Secret credential for Auth0 deployment' }
  }

  const domain = resolveDomain(component, connectivity, connectivityProvider)
  const base = buildApiBase(domain)

  const rollbackData: { priorPolicy?: string[]; priorFactors: Record<string, boolean> } = { priorFactors: {} }
  try {
    const { accessToken } = await fetchManagementToken({ domain, clientId: creds.clientId, clientSecret: creds.clientSecret })

    const priorPolicyArray = await getJson<string[]>(`${base}/${GUARDIAN_POLICIES_PATH}`, accessToken)
    const priorFactorsList = await getJson<Auth0GuardianFactor[]>(`${base}/${GUARDIAN_FACTORS_PATH}`, accessToken)
    if (!Array.isArray(priorPolicyArray) || !Array.isArray(priorFactorsList)) throw new Error('Invalid Guardian snapshot')
    const priorFactors = indexFactors(priorFactorsList)
    const desiredFactors = readFactorFields(item.fields)
    for (const key of Object.keys(desiredFactors)) {
      if (typeof priorFactors[key] !== 'boolean') throw new Error('Unable to read prior factor state for ' + key)
    }

    const policy = readString(item.fields.policy)
    if (!POLICY_VALUES.has(policy)) throw new Error('Invalid MFA policy')
    await sendJson('PUT', `${base}/${GUARDIAN_POLICIES_PATH}`, accessToken, policyToArray(policy))
    rollbackData.priorPolicy = priorPolicyArray

    for (const factorName of Object.keys(desiredFactors)) {
      await sendJson('PUT', `${base}/${GUARDIAN_FACTORS_PATH}/${encodeURIComponent(factorName)}`, accessToken, {
        enabled: desiredFactors[factorName],
      })
      rollbackData.priorFactors[factorName] = priorFactors[factorName]
    }

    return {
      success: true,
      message: `Applied MFA policy "${policy}" and ${Object.keys(desiredFactors).length} factor(s).`,
      artifacts: { policy, factors: desiredFactors },
      rollbackData,
    }
  } catch (error) {
    return {
      success: false,
      rollbackData,
      message: `Auth0 MFA deploy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    }
  }
}
