import { getJson, sendJson } from '../../lib/auth0Api'
import { readString } from '../../lib/fields'

type Colors = { primary: string; page_background: string }
type Org = { id: string; branding?: { logo_url?: string; colors?: Colors } }
const hex = /^#[a-fA-F0-9]{6}$/
const validId = (v: unknown): v is string => typeof v === 'string' && /^org_[a-zA-Z0-9_-]{5,100}$/.test(v)
const complete = (c?: Colors): c is Colors => !!c && hex.test(c.primary) && hex.test(c.page_background)

// Legacy canvases have neither field. An incomplete org selector must never fall through to tenant writes.
export function organization(fields: Record<string, unknown>) {
  const scope = fields.branding_scope ?? 'tenant'
  const id = readString(fields.organization_id)
  if (scope === 'tenant' && !id && !fields.organization_id) return null
  if (scope !== 'organization' || !validId(id))
    throw Error('Select Organization and enter its exact org_ ID, or clear the ID for tenant branding.')
  const colors = {
    primary: readString(fields.colors_primary),
    page_background: readString(fields.colors_page_background),
  }
  if (!complete(colors)) throw Error('Organization branding needs both six-digit hex colors.')
  if (
    ['logo_url', 'favicon_url', 'font_url', 'universal_login_body'].some((k) => readString(fields[k])) ||
    fields.universal_login_experience === 'classic' ||
    [fields.identifier_first, fields.webauthn_platform_first_factor].some((v) => v === true || v === 'true')
  )
    throw Error('Organization mode manages colors only. Clear login and tenant overrides.')
  return { id, colors }
}

export async function readOrg(base: string, token: string, id: string) {
  if (!validId(id)) throw Error('Invalid organization ID.')
  const live = await getJson<Org>(base + '/organizations/' + id, token)
  if (live.id !== id) throw Error('Unexpected organization returned by Auth0.')
  return live
}

export async function writeColors(base: string, token: string, live: Org, colors: Colors) {
  if (!validId(live.id) || !complete(colors)) throw Error('Invalid organization colors.')
  const branding = { ...live.branding, colors: { primary: colors.primary, page_background: colors.page_background } }
  await sendJson('PATCH', base + '/organizations/' + live.id, token, { branding })
}

export async function deployColors(base: string, token: string, target: { id: string; colors: Colors }) {
  const live = await readOrg(base, token, target.id)
  const prior = live.branding?.colors
  if (!complete(prior)) throw Error('Both organization colors must already be set so rollback can restore them.')
  await writeColors(base, token, live, target.colors)
  return {
    success: true,
    message: 'Updated organization colors only.',
    rollbackData: {
      kind: 'organization-colors',
      organizationId: target.id,
      prior: { primary: prior.primary, page_background: prior.page_background },
    },
  }
}

export async function restoreColors(
  base: string,
  token: string,
  data: { organizationId?: string; prior?: Colors },
  targetId?: string,
) {
  if (!validId(data.organizationId) || data.organizationId !== targetId || !complete(data.prior))
    throw Error('Missing or mismatched organization color snapshot.')
  const live = await readOrg(base, token, data.organizationId)
  await writeColors(base, token, live, data.prior)
  const result = (await readOrg(base, token, live.id)).branding?.colors
  if (result?.primary !== data.prior.primary || result.page_background !== data.prior.page_background)
    throw Error('Could not confirm the original organization colors.')
  return { success: true, message: 'Restored and verified both organization colors.' }
}
