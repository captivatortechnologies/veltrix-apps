import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  listCredentials,
  createCredential,
  updateCredential,
  removeCredential,
  listEnvironments,
  resolveTool,
  testConnection,
  startOnboarding,
  listInventory,
  addInventoryItem,
  updateInventoryItem,
  fetchAppOnboardings,
  type OnboardPending,
  type CredentialSummary,
  type EnvironmentRef,
  type TestConnectionResult,
} from '../client'
import { EnvironmentRequiredNotice } from './EnvironmentRequiredNotice'
import {
  Card,
  CardHeader,
  CardBody,
  Button,
  Badge,
  Input,
  Select,
  FormDialog,
  DataTable,
  FilterBar,
  SortSelect,
  Pagination,
  useConfirmDialog,
  type DataTableColumn,
  type FilterDefinition,
  type SortOption,
} from '../ui'
import { OnboardingPendingPanel } from './OnboardingPendingPanel'
import { useOnboardingCompletion } from './useOnboardingCompletion'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

/** `aws_account_id` → "Aws account id" — the fallback label for an up-front setting. */
function humanizeKey(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : key
}

/** Per-connection test state: in-flight, or the last result. */
type TestState = { loading: true } | TestConnectionResult

interface FormState {
  name: string
  environmentId: string
  environmentType: string
  authType: string
  username: string
  secret: string
  endpoint: string
}

const BLANK_FORM: FormState = {
  name: '',
  environmentId: '',
  environmentType: '',
  authType: 'password',
  username: '',
  secret: '',
  endpoint: '',
}

/** Display labels for environment-type values (kept in sync with the platform env-type list). */
const ENV_TYPE_LABELS: Record<string, string> = {
  production: 'Production',
  'pre-production': 'Pre-production',
  staging: 'Staging',
  qa: 'QA',
  uat: 'UAT',
  development: 'Development',
  testing: 'Testing',
  sandbox: 'Sandbox',
  dr: 'DR (Disaster Recovery)',
  demo: 'Demo',
  other: 'Other',
}
const envTypeLabel = (t: string): string => ENV_TYPE_LABELS[t] ?? t

// Map the auth choice to/from the platform credential `type`. Token secrets are
// only encrypted at rest for 'API_KEY'/'TOKEN' — so token auth stores 'TOKEN'.
function toCredentialType(authType: string): string {
  return authType === 'token' ? 'TOKEN' : 'PASSWORD'
}

/** Host portion of an endpoint URL (no scheme/path) — a component's hostname. */
function hostFromEndpoint(endpoint: string): string {
  const trimmed = (endpoint || '').trim()
  if (!trimmed) return ''
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    return new URL(withScheme).host
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').replace(/[/?#].*$/, '')
  }
}

/**
 * Port portion of an endpoint URL — an explicit port if present, else the
 * scheme default (443 for https, 80 for http). The platform's component create
 * schema requires `port`, so a deploy target always needs one.
 */
function portFromEndpoint(endpoint: string): string {
  const trimmed = (endpoint || '').trim()
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.port) return url.port
    return url.protocol === 'http:' ? '80' : '443'
  } catch {
    return '443'
  }
}

/**
 * Ensure a deploy-target Component exists for a just-saved connection. A
 * connection is only a credential; deploying requires a Component whose `type`
 * includes the app's componentType (the deploy engine reads its hostname for the
 * target and resolves the linked credential). Idempotent per (componentType,
 * environment): updates the matching target's host/credential link, else creates
 * one. Requires an endpoint (its host becomes the component hostname); a blank
 * endpoint is a no-op. Callers treat any failure as non-fatal.
 */
async function ensureConnectionComponent(params: {
  componentType: string
  toolId?: string
  credentialId: string
  endpoint: string
  environmentId: string
}): Promise<void> {
  const hostname = hostFromEndpoint(params.endpoint)
  if (!hostname) {
    throw new Error('An endpoint is required to register a deploy target for this connection.')
  }
  const items = await listInventory()
  const existing = items.find(
    (c) =>
      (c.type ?? []).includes(params.componentType) &&
      (params.environmentId ? (c.tags ?? []).some((t) => t.id === params.environmentId) : true),
  )
  const input = {
    hostname,
    port: portFromEndpoint(params.endpoint),
    type: [params.componentType],
    toolId: params.toolId,
    credentialId: params.credentialId,
    tagIds: params.environmentId ? [params.environmentId] : [],
  }
  if (existing) await updateInventoryItem(existing.id, input)
  else await addInventoryItem(input)
}
function fromCredentialType(type: string | null | undefined): string {
  return type === 'TOKEN' ? 'token' : 'password'
}

/**
 * Reusable Connections manager: full credential CRUD (username/password or
 * token, plus the API endpoint each reaches), tied to an Environment, with a
 * per-row "Test connectivity" button that runs the app's own testConnection
 * handler. Every app renders this with its own `appName`/`appId` and auth labels;
 * the data (credentials) stays platform-owned. Secrets are write-only — set here,
 * never read back.
 */
export const ConnectionsManager: React.FC<ConnectionsManagerProps> = ({
  appName,
  appId,
  title = 'Connections',
  namePlaceholder = 'e.g. Production API',
  endpointPlaceholder = 'e.g. https://api.example.com',
  endpointHelper = 'API base URL / endpoint this connection reaches.',
  usernameLabel = 'Username',
  tokenLabel = 'API token',
  tokenUsernamePlaceholder = 'service account (optional)',
  passwordUsernamePlaceholder = 'e.g. svc_veltrix',
  usernameOptionalForToken = true,
  onboarding,
  onboardings,
  componentType,
}) => {
  const { confirm } = useConfirmDialog()
  const authTypes = useMemo(
    () => [
      { value: 'password', label: 'Username & password' },
      { value: 'token', label: tokenLabel },
    ],
    [tokenLabel],
  )

  const [connections, setConnections] = useState<CredentialSummary[]>([])
  const [environments, setEnvironments] = useState<EnvironmentRef[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [environmentFilter, setEnvironmentFilter] = useState<string | null>(null)
  const [authTypeFilter, setAuthTypeFilter] = useState<string | null>(null)
  const [sortField, setSortField] = useState('name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CredentialSummary | null>(null)
  const [form, setForm] = useState<FormState>(BLANK_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [tests, setTests] = useState<Record<string, TestState>>({})

  // --- One-click onboarding ("Connect …") state ---
  const [onboardOpen, setOnboardOpen] = useState(false)
  const [onboardName, setOnboardName] = useState('')
  const [onboardEnvironmentId, setOnboardEnvironmentId] = useState('')
  const [onboardSettings, setOnboardSettings] = useState<Record<string, string>>({})
  const [onboardSubmitting, setOnboardSubmitting] = useState(false)
  const [onboardError, setOnboardError] = useState<string | null>(null)
  // A pending (polled) flow: the admin does a step elsewhere while we verify.
  const [pendingFlow, setPendingFlow] = useState<{ pending: OnboardPending; authorizeUrl: string } | null>(null)
  // A connection the provider's redirect just brought us back with, whose
  // deploy target still has to be registered once the descriptors are known.
  const [returnedConnection, setReturnedConnection] = useState<{ connectionId: string; provider: string | null } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // The "Connect …" option is offered on every app, one button per declared
  // provider. The list is the `onboardings`/`onboarding` prop when the page
  // passes one, else self-fetched from /apps/enabled. When empty, a disabled
  // button says this app is credential-only (username/password or API token).
  const [fetchedOnboardings, setFetchedOnboardings] = useState<OnboardingDescriptorSummary[]>([])
  const effectiveOnboardings = useMemo(
    () => onboardings ?? (onboarding ? [onboarding] : fetchedOnboardings),
    [onboardings, onboarding, fetchedOnboardings],
  )
  // The provider whose dialog is open (or whose pending flow is running).
  const [activeProvider, setActiveProvider] = useState<string | null>(null)
  const effectiveOnboarding =
    effectiveOnboardings.find((d) => d.provider === activeProvider) ?? effectiveOnboardings[0] ?? null

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const tool = await resolveTool(appName)
      const [creds, envs] = await Promise.all([
        tool ? listCredentials(tool.id) : Promise.resolve([] as CredentialSummary[]),
        listEnvironments(),
      ])
      setConnections(creds)
      setEnvironments(envs)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setIsLoading(false)
    }
  }, [appName])

  useEffect(() => {
    void load()
  }, [load])

  // Self-resolve the onboarding descriptors when the page didn't pass any.
  useEffect(() => {
    if (onboarding || onboardings) return
    let cancelled = false
    void fetchAppOnboardings(appId).then((list) => {
      if (cancelled) return
      setFetchedOnboardings(
        list.map((d) => ({
          provider: d.provider,
          label: d.label,
          description: d.description,
          brokered: d.brokered ?? false,
          requiredSettings: d.requiredSettings ?? [],
          requiredSettingLabels: d.requiredSettingLabels,
          componentType: d.componentType,
        })),
      )
    })
    return () => {
      cancelled = true
    }
  }, [appId, onboarding, onboardings])

  // Surface the result of a completed onboarding redirect
  // (`…/connections?onboarded=ok|error`) and strip the params from the URL.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const outcome = params.get('onboarded')
    if (!outcome) return
    if (outcome === 'ok') {
      setNotice(
        params.get('pending') === 'manual'
          ? 'Connection created. One manual step remains — see the connection to finish setup.'
          : 'Connection created successfully.',
      )
      const connectionId = params.get('connectionId')
      if (connectionId) setReturnedConnection({ connectionId, provider: params.get('provider') })
    } else {
      setError(`Onboarding failed: ${params.get('reason') || 'unknown error'}`)
    }
    params.delete('onboarded')
    params.delete('pending')
    params.delete('reason')
    params.delete('connectionId')
    params.delete('provider')
    const qs = params.toString()
    window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
  }, [])

  const openOnboard = (provider: string) => {
    setActiveProvider(provider)
    setOnboardName('')
    setOnboardEnvironmentId('')
    setOnboardSettings({})
    setOnboardError(null)
    setOnboardOpen(true)
  }

  const handleStartOnboarding = async () => {
    if (!effectiveOnboarding) return
    const name = onboardName.trim()
    if (!name) {
      setOnboardError('Name is required')
      return
    }
    if (!onboardEnvironmentId) {
      setOnboardError('Environment is required')
      return
    }
    const missing = effectiveOnboarding.requiredSettings.filter((k) => !onboardSettings[k]?.trim())
    if (missing.length > 0) {
      setOnboardError(`Please provide: ${missing.join(', ')}`)
      return
    }
    setOnboardSubmitting(true)
    setOnboardError(null)
    try {
      const { authorizeUrl, pending } = await startOnboarding(appId, {
        provider: effectiveOnboarding.provider,
        environmentId: onboardEnvironmentId,
        connectionName: name,
        settings: onboardSettings,
      })
      if (pending) {
        // The provider never redirects back: show the step to perform and poll
        // until the platform can verify it (see useOnboardingCompletion).
        setOnboardOpen(false)
        setOnboardSubmitting(false)
        setPendingFlow({ pending, authorizeUrl })
        if (authorizeUrl && pending.openInNewTab && typeof window !== 'undefined') {
          window.open(authorizeUrl, '_blank', 'noopener,noreferrer')
        }
        return
      }
      // Full-page navigation to the provider's hosted consent page. The
      // platform's static callback redirects back here with `?onboarded=…`.
      if (typeof window !== 'undefined') window.location.assign(authorizeUrl)
    } catch (e) {
      setOnboardError((e as Error).message)
      setOnboardSubmitting(false)
    }
  }

  // An onboarded connection is only a credential until it is also a deploy
  // target: register the component for it the same way a manual add does,
  // typed per provider (`componentType` on the descriptor, else the page's).
  const registerOnboardedComponent = useCallback(
    async (credentialId: string, provider: string | null): Promise<string | null> => {
      const descriptor = effectiveOnboardings.find((d) => d.provider === provider)
      const type = descriptor?.componentType ?? componentType
      if (!type) return null
      try {
        const tool = await resolveTool(appName)
        if (!tool) return null
        const credential = (await listCredentials(tool.id)).find((c) => c.id === credentialId)
        if (!credential) return null
        await ensureConnectionComponent({
          componentType: type,
          toolId: tool.id,
          credentialId,
          endpoint: credential.endpoint ?? '',
          environmentId: credential.tags?.[0]?.id ?? '',
        })
        return null
      } catch (e) {
        return `Connection created, but registering its deploy target failed: ${(e as Error).message}`
      }
    },
    [appName, componentType, effectiveOnboardings],
  )

  const completion = useOnboardingCompletion(appId, pendingFlow?.pending ?? null, (done) => {
    void registerOnboardedComponent(done.connectionId, activeProvider).then((problem) => {
      setNotice(
        problem ??
          (done.manualStepsPending
            ? `Connection "${done.connectionName}" created. One manual step remains — see the connection to finish setup.`
            : `Connection "${done.connectionName}" created successfully.`),
      )
      void load()
    })
  })

  useEffect(() => {
    if (!returnedConnection) return
    if (!effectiveOnboardings.length && !componentType) return
    const { connectionId, provider } = returnedConnection
    setReturnedConnection(null)
    void registerOnboardedComponent(connectionId, provider).then((problem) => {
      if (problem) setNotice(problem)
      void load()
    })
  }, [returnedConnection, effectiveOnboardings, componentType, registerOnboardedComponent, load])

  const openCreate = () => {
    setEditing(null)
    setForm(BLANK_FORM)
    setFormError(null)
    setDialogOpen(true)
  }

  const openEdit = (row: CredentialSummary) => {
    setEditing(row)
    setForm({
      name: row.name ?? '',
      environmentId: row.tags?.[0]?.id ?? '',
      environmentType: row.environmentType ?? '',
      authType: fromCredentialType(row.type),
      username: row.username ?? '',
      secret: '',
      endpoint: row.endpoint ?? '',
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const closeDialog = useCallback(() => {
    if (submitting) return
    setDialogOpen(false)
  }, [submitting])

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async () => {
    const name = form.name.trim()
    if (!name) {
      setFormError('Name is required')
      return
    }
    if (!form.environmentId) {
      setFormError('Environment is required')
      return
    }
    setSubmitting(true)
    setFormError(null)

    const secret = form.secret.trim()
    const username = form.username.trim()
    const endpoint = form.endpoint.trim()
    const tagIds = [form.environmentId]

    try {
      let credentialId: string
      let toolId: string | undefined
      if (editing) {
        const update: Record<string, unknown> = {
          name,
          username,
          type: toCredentialType(form.authType),
          endpoint,
          environmentType: form.environmentType || null,
          tagIds,
        }
        if (secret) {
          if (form.authType === 'token') update.apiToken = secret
          else update.password = secret
        }
        await updateCredential(editing.id, update)
        credentialId = editing.id
      } else {
        const tool = await resolveTool(appName)
        if (!tool) {
          throw new Error(
            `No "${appName}" tool found for your organization — make sure the app is installed before adding connections.`,
          )
        }
        toolId = tool.id
        const created = await createCredential({
          name,
          username,
          password: form.authType === 'password' ? secret : '',
          apiToken: form.authType === 'token' ? secret : undefined,
          type: toCredentialType(form.authType),
          endpoint,
          environmentType: form.environmentType || null,
          toolId: tool.id,
          tagIds,
        })
        credentialId = created.id
      }

      // Register/refresh the deploy target so the app can actually deploy to this
      // connection. Best-effort — a component failure must not lose the saved
      // credential, so surface it as a notice and let the user re-save to retry.
      if (componentType) {
        try {
          if (!toolId) toolId = (await resolveTool(appName))?.id
          await ensureConnectionComponent({
            componentType,
            toolId,
            credentialId,
            endpoint,
            environmentId: form.environmentId,
          })
        } catch (compErr) {
          setNotice(
            `Connection saved, but registering its deploy target failed: ${(compErr as Error).message} ` +
              'Re-save the connection to retry.',
          )
        }
      }

      setDialogOpen(false)
      await load()
    } catch (e) {
      setFormError((e as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (row: CredentialSummary) => {
    const ok = await confirm({
      title: 'Remove connection',
      message: `Remove the connection "${row.name}"? This cannot be undone.`,
      confirmText: 'Remove',
      cancelText: 'Cancel',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await removeCredential(row.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handleTest = async (row: CredentialSummary) => {
    setTests((t) => ({ ...t, [row.id]: { loading: true } }))
    try {
      const result = await testConnection(appId, row.id)
      setTests((t) => ({ ...t, [row.id]: result }))
    } catch (e) {
      setTests((t) => ({ ...t, [row.id]: { ok: false, message: (e as Error).message } }))
    }
  }

  const columns: DataTableColumn<CredentialSummary>[] = [
    { key: 'name', header: 'Name', render: (row) => <strong>{row.name}</strong> },
    {
      key: 'environment',
      header: 'Environment',
      render: (row) =>
        row.tags && row.tags.length > 0 ? (
          <Badge variant="info" size="sm">
            {row.tags[0].name}
          </Badge>
        ) : (
          <Badge variant="warning" size="sm">
            none
          </Badge>
        ),
    },
    { key: 'username', header: usernameLabel, render: (row) => row.username || '—' },
    {
      key: 'auth',
      header: 'Auth',
      render: (row) => (
        <Badge variant={row.hasSecret ? 'success' : 'warning'} size="sm">
          {row.type === 'TOKEN' ? 'token' : 'password'}
          {row.hasSecret ? '' : ' · no secret'}
        </Badge>
      ),
    },
    { key: 'endpoint', header: 'Endpoint', render: (row) => row.endpoint || '—' },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => {
        const t = tests[row.id]
        const loading = !!t && 'loading' in t
        const result = t && !('loading' in t) ? t : null
        return (
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
            {result ? (
              <span
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: 340 }}
                title={[result.message, ...(result.details ?? [])].filter(Boolean).join('\n')}
              >
                <Badge variant={result.ok ? 'success' : 'danger'} size="sm">
                  {result.ok ? '✓' : '✗'}
                </Badge>
                <span
                  style={{
                    fontSize: 12,
                    color: result.ok ? 'var(--color-success, #16a34a)' : 'var(--color-danger, #dc2626)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {result.message}
                  {result.latencyMs != null ? ` · ${result.latencyMs} ms` : ''}
                </span>
              </span>
            ) : null}
            <Button variant="ghost" size="sm" isLoading={loading} onClick={() => void handleTest(row)}>
              Test
            </Button>
            <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void handleDelete(row)}>
              Remove
            </Button>
          </div>
        )
      },
    },
  ]

  const isToken = form.authType === 'token'
  const secretLabel = isToken ? tokenLabel : 'Password'
  const usernameFieldLabel =
    isToken && usernameOptionalForToken ? `${usernameLabel} (optional)` : usernameLabel
  const environmentOptions = [
    { value: '', label: environments.length ? '— Select environment —' : '— No environments —' },
    ...environments.map((e) => ({ value: e.id, label: e.name })),
  ]

  // Dependent on the selected environment: the type(s) it's classified as. The
  // connection's creds can be scoped to one of them ("Any type" = all).
  const selectedEnv = environments.find((e) => e.id === form.environmentId)
  const selectedEnvTypes = selectedEnv?.environmentTypes ?? []
  const environmentTypeOptions = [
    { value: '', label: 'Any type' },
    ...selectedEnvTypes.map((t) => ({ value: t, label: envTypeLabel(t) })),
  ]

  const environmentFilterOptions = environments.map((e) => ({ value: e.id, label: e.name }))
  const sortOptions: SortOption[] = [
    { value: 'name', label: 'Name' },
    { value: 'environment', label: 'Environment' },
    { value: 'username', label: usernameLabel },
  ]
  const filters: FilterDefinition[] = [
    {
      key: 'environment',
      label: 'Environment',
      options: environmentFilterOptions,
      value: environmentFilter,
      onChange: setEnvironmentFilter,
      alwaysVisible: true,
    },
    {
      key: 'authType',
      label: 'Auth method',
      options: authTypes,
      value: authTypeFilter,
      onChange: setAuthTypeFilter,
    },
  ]

  const filteredSorted = useMemo(() => {
    const term = search.trim().toLowerCase()
    const rows = connections.filter((row) => {
      if (term) {
        const haystack = `${row.name ?? ''} ${row.username ?? ''} ${row.endpoint ?? ''}`.toLowerCase()
        if (!haystack.includes(term)) return false
      }
      if (environmentFilter && row.tags?.[0]?.id !== environmentFilter) return false
      if (authTypeFilter && fromCredentialType(row.type) !== authTypeFilter) return false
      return true
    })
    const dir = sortDir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      switch (sortField) {
        case 'environment':
          return (a.tags?.[0]?.name ?? '').localeCompare(b.tags?.[0]?.name ?? '') * dir
        case 'username':
          return (a.username ?? '').localeCompare(b.username ?? '') * dir
        case 'name':
        default:
          return (a.name ?? '').localeCompare(b.name ?? '') * dir
      }
    })
  }, [connections, search, environmentFilter, authTypeFilter, sortField, sortDir])

  const pageRows = useMemo(
    () => filteredSorted.slice((page - 1) * pageSize, page * pageSize),
    [filteredSorted, page, pageSize],
  )

  useEffect(() => {
    setPage(1)
  }, [search, environmentFilter, authTypeFilter, sortField, sortDir])

  return (
    <Card variant="bordered">
      <CardHeader
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={() => void load()} isLoading={isLoading}>
              Refresh
            </Button>
            {effectiveOnboardings.length ? (
              effectiveOnboardings.map((d, index) => (
                <Button key={d.provider} variant={index === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => openOnboard(d.provider)}>
                  {d.label}
                </Button>
              ))
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled
                title="OAuth integration isn't available for this app — connect with a username/password or API token."
              >
                Integrate via OAuth
              </Button>
            )}
            <Button variant={effectiveOnboardings.length ? 'secondary' : 'primary'} size="sm" onClick={openCreate}>
              Add connection
            </Button>
          </div>
        }
      >
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h2>
      </CardHeader>
      <CardBody>
        {notice ? (
          <div role="status" style={{ marginBottom: 12 }}>
            <Badge variant="success" size="sm">
              {notice}
            </Badge>
          </div>
        ) : null}
        {error ? (
          <p role="alert">Failed to load connections: {error}</p>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <FilterBar
                search={{ value: search, onChange: setSearch, placeholder: 'Search connections…' }}
                filters={filters}
                onClearAll={() => {
                  setSearch('')
                  setEnvironmentFilter(null)
                  setAuthTypeFilter(null)
                }}
              />
              <SortSelect
                options={sortOptions}
                value={sortField}
                direction={sortDir}
                onChange={(field, direction) => {
                  setSortField(field)
                  setSortDir(direction)
                }}
              />
            </div>
            <DataTable
              columns={columns}
              data={pageRows}
              rowKey={(row) => row.id}
              isLoading={isLoading}
              emptyState={{
                title: 'No connections yet',
                description:
                  'Add the credentials this app authenticates with (username/password or a token) and the endpoint they reach.',
              }}
            />
            <div style={{ marginTop: 12 }}>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalItems={filteredSorted.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                pageSizeOptions={[10, 25, 50]}
              />
            </div>
          </>
        )}
      </CardBody>

      <FormDialog
        isOpen={dialogOpen}
        onClose={closeDialog}
        title={editing ? `Edit connection "${editing.name}"` : 'Add connection'}
        description="Credentials this app authenticates with, plus the API endpoint they reach."
        onSubmit={handleSubmit}
        submitText={editing ? 'Save changes' : 'Add connection'}
        isSubmitting={submitting}
        submitDisabled={!form.name.trim() || !form.environmentId}
        error={formError}
        size="md"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {environments.length === 0 && <EnvironmentRequiredNotice />}
          <Input
            label="Name"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder={namePlaceholder}
            fullWidth
            autoFocus
            spellCheck={false}
            autoComplete="off"
          />
          <Select
            label="Environment"
            options={environmentOptions}
            value={form.environmentId}
            onChange={(value) => setForm((prev) => ({ ...prev, environmentId: value, environmentType: '' }))}
            helperText="The deployment scope this connection belongs to. Manage environments under Environments."
            fullWidth
          />
          {selectedEnvTypes.length > 0 && (
            <Select
              label="Applies to type (optional)"
              options={environmentTypeOptions}
              value={form.environmentType}
              onChange={(value) => setField('environmentType', value)}
              helperText="Scope these credentials to a specific type within the environment. 'Any type' applies to all of its types."
              fullWidth
            />
          )}
          <Input
            label="Endpoint (optional)"
            value={form.endpoint}
            onChange={(e) => setField('endpoint', e.target.value)}
            placeholder={endpointPlaceholder}
            helperText={endpointHelper}
            fullWidth
            spellCheck={false}
            autoComplete="off"
          />
          <Select
            label="Auth method"
            options={authTypes}
            value={form.authType}
            onChange={(value) => setField('authType', value)}
            fullWidth
          />
          <Input
            label={usernameFieldLabel}
            value={form.username}
            onChange={(e) => setField('username', e.target.value)}
            placeholder={isToken ? tokenUsernamePlaceholder : passwordUsernamePlaceholder}
            fullWidth
            spellCheck={false}
            autoComplete="off"
          />
          <Input
            label={secretLabel}
            type="password"
            value={form.secret}
            onChange={(e) => setField('secret', e.target.value)}
            placeholder={editing ? 'leave blank to keep current' : ''}
            helperText="Write-only — stored securely and never shown again."
            fullWidth
            autoComplete="new-password"
          />
        </div>
      </FormDialog>

      {effectiveOnboarding ? (
        <FormDialog
          isOpen={onboardOpen}
          onClose={() => {
            if (!onboardSubmitting) setOnboardOpen(false)
          }}
          title={effectiveOnboarding.label}
          description={
            effectiveOnboarding.description ??
            (effectiveOnboarding.brokered
              ? "You'll approve this on your provider's sign-in page — no secret is entered or stored here."
              : "You'll authorize this on your provider's sign-in page.")
          }
          onSubmit={handleStartOnboarding}
          submitText="Continue"
          isSubmitting={onboardSubmitting}
          submitDisabled={!onboardName.trim() || !onboardEnvironmentId}
          error={onboardError}
          size="md"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {environments.length === 0 && <EnvironmentRequiredNotice />}
            <Input
              label="Name"
              value={onboardName}
              onChange={(e) => setOnboardName(e.target.value)}
              placeholder={namePlaceholder}
              fullWidth
              autoFocus
              spellCheck={false}
              autoComplete="off"
            />
            <Select
              label="Environment"
              options={environmentOptions}
              value={onboardEnvironmentId}
              onChange={(value) => setOnboardEnvironmentId(value)}
              helperText="The deployment scope this connection belongs to."
              fullWidth
            />
            {effectiveOnboarding.requiredSettings.map((key) => (
              <Input
                key={key}
                label={effectiveOnboarding.requiredSettingLabels?.[key] ?? humanizeKey(key)}
                value={onboardSettings[key] ?? ''}
                onChange={(e) =>
                  setOnboardSettings((prev) => ({ ...prev, [key]: e.target.value }))
                }
                fullWidth
                spellCheck={false}
                autoComplete="off"
              />
            ))}
          </div>
        </FormDialog>
      ) : null}

      {pendingFlow ? (
        <OnboardingPendingPanel
          pending={pendingFlow.pending}
          authorizeUrl={pendingFlow.authorizeUrl}
          status={completion.status}
          onVerifyNow={completion.verifyNow}
          onClose={() => setPendingFlow(null)}
        />
      ) : null}
    </Card>
  )
}

export default ConnectionsManager

export { EnvironmentRequiredNotice, ENVIRONMENTS_PATH } from './EnvironmentRequiredNotice'
