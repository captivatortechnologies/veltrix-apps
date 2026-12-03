import type { TestConnectionResult } from '../client'

export interface ConnectionsManagerProps {
  /**
   * Platform Tool name — MUST equal the app's manifest `name`. `resolveTool`
   * matches on it so new connections attach to this app's tool.
   */
  appName: string
  /** Manifest id — used to reach this app's connectivity-test route. */
  appId: string
  /** Card title. Defaults to "Connections". */
  title?: string
  /** Placeholder for the connection Name field. */
  namePlaceholder?: string
  /** Placeholder + helper for the Endpoint field. */
  endpointPlaceholder?: string
  endpointHelper?: string
  /**
   * Label for the account / key field (the credential's `username`). Defaults to
   * "Username"; pass e.g. "Access key" (Tenable) or "Client ID" (OAuth apps).
   */
  usernameLabel?: string
  /**
   * Label for the token/secret auth method + its secret field. Defaults to
   * "API token"; pass e.g. "API key" (Elastic), "Client secret" (OAuth),
   * "Secret key" (Tenable).
   */
  tokenLabel?: string
  /** Placeholder for the username field when token auth is selected. */
  tokenUsernamePlaceholder?: string
  /** Placeholder for the username field when password auth is selected. */
  passwordUsernamePlaceholder?: string
  /**
   * Whether the username field is optional under token auth (appends "(optional)"
   * to its label). Defaults to true — pass false for OAuth/key apps where the
   * username IS the required identifier (e.g. Client ID, Access key).
   */
  usernameOptionalForToken?: boolean
  /**
   * One-click onboarding descriptor (the client-safe subset the platform
   * advertises in the app's `/enabled` payload as `connection.onboarding`). When
   * provided, a primary "Connect …" button drives the platform onboarding flow
   * (e.g. Entra admin consent) — no secret is entered by the user. Omit it and
   * the manager renders exactly as before (manual "Add connection" only).
   */
  onboarding?: OnboardingDescriptorSummary
  /**
   * Every onboarding provider the app declares (one connect button each), for
   * apps that connect several kinds of target. Overrides `onboarding`; when
   * neither is passed the list is read from `/apps/enabled`.
   */
  onboardings?: OnboardingDescriptorSummary[]
  /**
   * The platform component type this app deploys to (a config type's
   * `targets.componentTypes`, e.g. "okta-org"). When set, saving a connection
   * ALSO registers/updates a deploy-target Component — hostname taken from the
   * endpoint, linked to the new credential + environment — so the app can
   * actually deploy. A connection alone is only a credential, not a deploy
   * target, so without this Deploy stays disabled. Omit for apps that manage
   * their own components.
   */
  componentType?: string
}

/** Client-safe onboarding descriptor from the `/enabled` payload. */
export interface OnboardingDescriptorSummary {
  provider: string
  /** Button/label text, e.g. "Connect Microsoft Defender". */
  label: string
  /** One sentence for the connect dialog; replaces the generic sign-in text. */
  description?: string
  /** True → brokered (no secret ever entered by the user). */
  brokered: boolean
  /** App settings the admin must supply before the consent redirect. */
  requiredSettings: string[]
  /** Labels for `requiredSettings` (falls back to a humanised key). */
  requiredSettingLabels?: Record<string, string>
  /** Component type connections from this provider become; defaults to the page's `componentType`. */
  componentType?: string
}

/** Per-connection test state: in-flight, or the last result. */
export type TestState = { loading: true } | TestConnectionResult

export type ConnectionAuthType = 'password' | 'token'

export interface ConnectionFormState {
  name: string
  environmentId: string
  environmentType: string
  authType: string
  username: string
  secret: string
  endpoint: string
}

export interface SelectChoice {
  value: string
  label: string
}

/** The copy the add/edit form takes from the page's props, defaults applied. */
export type ConnectionFormLabels = Required<
  Pick<
    ConnectionsManagerProps,
    | 'namePlaceholder'
    | 'endpointPlaceholder'
    | 'endpointHelper'
    | 'usernameLabel'
    | 'tokenLabel'
    | 'tokenUsernamePlaceholder'
    | 'passwordUsernamePlaceholder'
    | 'usernameOptionalForToken'
  >
>
