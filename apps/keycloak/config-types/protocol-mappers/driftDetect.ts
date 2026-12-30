import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildAdminClient, parseJson, resolveGrant } from '../../lib/keycloakApi'
import { readString, stringMapsEqual } from '../../lib/fields'
import { resolveClientByClientId } from '../../lib/clients'
import {
  findMapperByName,
  mapperBasePath,
  projectFromFields,
  projectFromLive,
  resolveClientScopeByName,
  type KeycloakProtocolMapperRep,
  type ProtocolMapperTargetType,
} from './_shared'

/**
 * Drift for protocol mappers: compare the fields we declare (protocolMapper,
 * config) against the live mapper in Keycloak. Best-effort — a mapper whose
 * target (client / client scope) can't be resolved, or whose own entry can't be
 * found, is skipped rather than raising false drift. Read-only:
 * GET {base}/protocol-mappers/models.
 */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity, connectivityProvider, canvas, settings } = ctx
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let checkedAll = true

  if (!resolveGrant(credential)) return { hasDrift: false, diffs, checked: false }

  const admin = buildAdminClient({ component, connectivity, connectivityProvider, credential, settings })

  for (const item of items) {
    const targetType = readString(item.fields.targetType) as ProtocolMapperTargetType
    const targetRef = readString(item.fields.targetRef)
    const name = readString(item.fields.name)
    if (!targetType || !targetRef || !name) continue

    let parentId: string | null = null
    try {
      if (targetType === 'client') {
        const client = await resolveClientByClientId(admin, targetRef)
        parentId = client?.id ?? null
      } else if (targetType === 'client-scope') {
        const scope = await resolveClientScopeByName(admin, targetRef)
        parentId = scope?.id ?? null
      }
    } catch {
      checkedAll = false
      continue
    }
    if (!parentId) { checkedAll = false; continue }

    const base = mapperBasePath(targetType, parentId)
    let match: KeycloakProtocolMapperRep | null
    try {
      const res = await admin.get(base)
      if (!res.ok) { checkedAll = false; continue }
      const list = parseJson<KeycloakProtocolMapperRep[]>(res.body) ?? []
      match = findMapperByName(list, name)
    } catch {
      checkedAll = false
      continue
    }
    if (!match) { checkedAll = false; continue }

    const label = `${targetType}:${targetRef}/${name}`
    const expected = projectFromFields(item.fields)
    const actual = projectFromLive(match)

    if (expected.protocolMapper !== actual.protocolMapper) {
      diffs.push({
        field: `${label}.protocolMapper`,
        expected: expected.protocolMapper,
        actual: actual.protocolMapper,
        severity: 'warning',
      })
    }

    // Keycloak can materialize the UserInfo default from the ID token flag.
    // Keep explicit overrides and all other unexpected keys visible as drift.
    const comparable = { ...actual.config }
    if (
      expected.protocolMapper === 'oidc-usermodel-attribute-mapper' &&
      expected.config['userinfo.token.claim'] === undefined &&
      expected.config['id.token.claim'] === 'true' &&
      comparable['userinfo.token.claim'] === 'true'
    ) {
      delete comparable['userinfo.token.claim']
    }
    if (!stringMapsEqual(expected.config, comparable)) {
      diffs.push({
        field: `${label}.config`,
        expected: expected.config,
        actual: actual.config,
        severity: 'warning',
      })
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(checkedAll ? {} : { checked: false }) }
}
