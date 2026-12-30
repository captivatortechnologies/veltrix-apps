import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  listCredentials,
  resolveTool,
  startOnboarding,
  fetchAppOnboardings,
  type OnboardPending,
} from '../client'
import { ensureConnectionComponent } from './deployTarget'
import { useOnboardingCompletion, type OnboardingCompletionStatus } from './useOnboardingCompletion'
import type { OnboardingDescriptorSummary } from './types'

export interface PendingOnboardingFlow {
  pending: OnboardPending
  authorizeUrl: string
}

export interface ConnectionOnboardingController {
  /** One "Connect …" button per descriptor; empty for credential-only apps. */
  descriptors: OnboardingDescriptorSummary[]
  /** The provider whose dialog is open (or whose pending flow is running). */
  active: OnboardingDescriptorSummary | null
  isOpen: boolean
  name: string
  environmentId: string
  settings: Record<string, string>
  submitting: boolean
  error: string | null
  setName: (value: string) => void
  setEnvironmentId: (value: string) => void
  setSetting: (key: string, value: string) => void
  open: (provider: string) => void
  close: () => void
  submit: () => Promise<void>
  /** A pending (polled) flow: the admin does a step elsewhere while we verify. */
  pendingFlow: PendingOnboardingFlow | null
  dismissPendingFlow: () => void
  completion: { status: OnboardingCompletionStatus; verifyNow: () => void }
}

interface UseConnectionOnboardingOptions {
  appId: string
  appName: string
  componentType?: string
  onboarding?: OnboardingDescriptorSummary
  onboardings?: OnboardingDescriptorSummary[]
  reload: () => Promise<void>
  onNotice: (message: string) => void
  onError: (message: string) => void
}

/**
 * One-click onboarding ("Connect …"): the descriptors on offer, the connect
 * dialog, a pending (polled) flow, and the result of a provider redirect.
 */
export function useConnectionOnboarding({
  appId,
  appName,
  componentType,
  onboarding,
  onboardings,
  reload,
  onNotice,
  onError,
}: UseConnectionOnboardingOptions): ConnectionOnboardingController {
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [environmentId, setEnvironmentId] = useState('')
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingFlow, setPendingFlow] = useState<PendingOnboardingFlow | null>(null)
  // A connection the provider's redirect just brought us back with, whose
  // deploy target still has to be registered once the descriptors are known.
  const [returnedConnection, setReturnedConnection] = useState<{ connectionId: string; provider: string | null } | null>(null)
  // The list is the `onboardings`/`onboarding` prop when the page passes one,
  // else self-fetched from /apps/enabled.
  const [fetched, setFetched] = useState<OnboardingDescriptorSummary[]>([])
  const descriptors = useMemo(
    () => onboardings ?? (onboarding ? [onboarding] : fetched),
    [onboardings, onboarding, fetched],
  )
  const [activeProvider, setActiveProvider] = useState<string | null>(null)
  const active = descriptors.find((d) => d.provider === activeProvider) ?? descriptors[0] ?? null

  useEffect(() => {
    if (onboarding || onboardings) return
    let cancelled = false
    void fetchAppOnboardings(appId).then((list) => {
      if (cancelled) return
      setFetched(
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
      onNotice(
        params.get('access') === 'read-only'
          ? params.get('autoRefresh') === 'yes'
            ? 'Read-only connection saved. Automatic renewal is on. Deployment targets are unchanged.'
            : params.get('renewed') === 'yes'
            ? 'Read-only connection renewed. Deployment targets are unchanged.'
            : 'Read-only connection created. Deployment targets are unchanged.'
          : params.get('pending') === 'manual'
          ? 'Connection created. One manual step remains — see the connection to finish setup.'
          : 'Connection created successfully.',
      )
      const connectionId = params.get('connectionId')
      if (connectionId && params.get('access') !== 'read-only') setReturnedConnection({ connectionId, provider: params.get('provider') })
    } else {
      onError(`Onboarding failed: ${params.get('reason') || 'unknown error'}`)
    }
    for (const key of ['onboarded', 'pending', 'reason', 'connectionId', 'provider', 'access', 'renewed', 'autoRefresh']) params.delete(key)
    const qs = params.toString()
    window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
  }, [onNotice, onError])

  const open = useCallback((provider: string) => {
    setActiveProvider(provider)
    setName('')
    setEnvironmentId('')
    setSettings({})
    setError(null)
    setIsOpen(true)
  }, [])

  const close = useCallback(() => {
    if (!submitting) setIsOpen(false)
  }, [submitting])

  const setSetting = useCallback(
    (key: string, value: string) => setSettings((prev) => ({ ...prev, [key]: value })),
    [],
  )

  const submit = async () => {
    if (!active) return
    const connectionName = name.trim()
    if (!connectionName) {
      setError('Name is required')
      return
    }
    if (!environmentId) {
      setError('Environment is required')
      return
    }
    const missing = active.requiredSettings.filter((k) => !settings[k]?.trim())
    if (missing.length > 0) {
      setError(`Please provide: ${missing.join(', ')}`)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const { authorizeUrl, pending } = await startOnboarding(appId, {
        provider: active.provider,
        environmentId,
        connectionName,
        settings,
      })
      if (pending) {
        // The provider never redirects back: show the step to perform and poll
        // until the platform can verify it (see useOnboardingCompletion).
        setIsOpen(false)
        setSubmitting(false)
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
      setError((e as Error).message)
      setSubmitting(false)
    }
  }

  // An onboarded connection is only a credential until it is also a deploy
  // target: register the component for it the same way a manual add does,
  // typed per provider (`componentType` on the descriptor, else the page's).
  const registerOnboardedComponent = useCallback(
    async (credentialId: string, provider: string | null): Promise<string | null> => {
      const descriptor = descriptors.find((d) => d.provider === provider)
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
          preserveExisting: true,
          endpoint: credential.endpoint ?? '',
          environmentId: credential.tags?.[0]?.id ?? '',
        })
        return null
      } catch (e) {
        return `Connection created, but registering its deploy target failed: ${(e as Error).message}`
      }
    },
    [appName, componentType, descriptors],
  )

  const completion = useOnboardingCompletion(appId, pendingFlow?.pending ?? null, (done) => {
    void registerOnboardedComponent(done.connectionId, activeProvider).then((problem) => {
      onNotice(
        problem ??
          (done.manualStepsPending
            ? `Connection "${done.connectionName}" created. One manual step remains — see the connection to finish setup.`
            : `Connection "${done.connectionName}" created successfully.`),
      )
      void reload()
    })
  })

  useEffect(() => {
    if (!returnedConnection) return
    if (!descriptors.length && !componentType) return
    const { connectionId, provider } = returnedConnection
    setReturnedConnection(null)
    void registerOnboardedComponent(connectionId, provider).then((problem) => {
      if (problem) onNotice(problem)
      void reload()
    })
  }, [returnedConnection, descriptors, componentType, registerOnboardedComponent, reload, onNotice])

  const dismissPendingFlow = useCallback(() => setPendingFlow(null), [])

  return {
    descriptors,
    active,
    isOpen,
    name,
    environmentId,
    settings,
    submitting,
    error,
    setName,
    setEnvironmentId,
    setSetting,
    open,
    close,
    submit,
    pendingFlow,
    dismissPendingFlow,
    completion,
  }
}
