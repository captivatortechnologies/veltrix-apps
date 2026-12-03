import { useCallback, useState } from 'react'
import { createCredential, updateCredential, resolveTool, type CredentialSummary } from '../client'
import { fromCredentialType, toCredentialType } from './connectionUtils'
import { ensureConnectionComponent } from './deployTarget'
import type { ConnectionFormState } from './types'

const BLANK_FORM: ConnectionFormState = {
  name: '',
  environmentId: '',
  environmentType: '',
  authType: 'password',
  username: '',
  secret: '',
  endpoint: '',
}

export interface ConnectionFormController {
  isOpen: boolean
  /** The connection being edited, or null when adding one. */
  editing: CredentialSummary | null
  form: ConnectionFormState
  submitting: boolean
  error: string | null
  setField: <K extends keyof ConnectionFormState>(key: K, value: ConnectionFormState[K]) => void
  /** Picking an environment resets the type scoped within it. */
  selectEnvironment: (environmentId: string) => void
  openCreate: () => void
  openEdit: (row: CredentialSummary) => void
  close: () => void
  submit: () => Promise<void>
}

interface UseConnectionFormOptions {
  appName: string
  componentType?: string
  /** Runs after the credential is saved and the dialog has closed. */
  onSaved: () => Promise<void>
  onNotice: (message: string) => void
}

/** State and save logic for the add/edit connection dialog. */
export function useConnectionForm({
  appName,
  componentType,
  onSaved,
  onNotice,
}: UseConnectionFormOptions): ConnectionFormController {
  const [isOpen, setIsOpen] = useState(false)
  const [editing, setEditing] = useState<CredentialSummary | null>(null)
  const [form, setForm] = useState<ConnectionFormState>(BLANK_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openCreate = useCallback(() => {
    setEditing(null)
    setForm(BLANK_FORM)
    setError(null)
    setIsOpen(true)
  }, [])

  const openEdit = useCallback((row: CredentialSummary) => {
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
    setError(null)
    setIsOpen(true)
  }, [])

  const close = useCallback(() => {
    if (submitting) return
    setIsOpen(false)
  }, [submitting])

  const setField = useCallback(
    <K extends keyof ConnectionFormState>(key: K, value: ConnectionFormState[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    [],
  )

  const selectEnvironment = useCallback(
    (environmentId: string) => setForm((prev) => ({ ...prev, environmentId, environmentType: '' })),
    [],
  )

  const submit = async () => {
    const name = form.name.trim()
    if (!name) {
      setError('Name is required')
      return
    }
    if (!form.environmentId) {
      setError('Environment is required')
      return
    }
    setSubmitting(true)
    setError(null)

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
          onNotice(
            `Connection saved, but registering its deploy target failed: ${(compErr as Error).message} ` +
              'Re-save the connection to retry.',
          )
        }
      }

      setIsOpen(false)
      await onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return { isOpen, editing, form, submitting, error, setField, selectEnvironment, openCreate, openEdit, close, submit }
}
