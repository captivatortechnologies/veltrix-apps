import React, { useCallback, useRef, useState } from 'react'
import { addInventoryItem, resolveTool, updateInventoryItem, type InventoryItem } from '../client'
import { EnvironmentRequiredNotice } from '../connections/EnvironmentRequiredNotice'
import { FormDialog, Input, MultiSelect, Select, type SelectOption } from '../ui'
import { STACK, columns } from './layout'
import { blankForm, errorMessage, formFromServer, toInventoryInput, validateForm } from './serverUtils'
import type { AccessServerLookups } from './useAccessServersData'
import type { AccessServerFormState, AccessServersConfig } from './types'

const NONE_OPTION: SelectOption = { value: '', label: '— None —' }

type InputChange = React.ChangeEvent<HTMLInputElement>

export interface AccessServerFormDialogProps {
  /** The server being edited, or null to add one. */
  server: InventoryItem | null
  config: AccessServersConfig
  lookups: AccessServerLookups
  onClose: () => void
  /** Called after the server was created or updated. */
  onSaved: () => void | Promise<void>
}

function named(items: { id: string; name: string }[]): SelectOption[] {
  return items.map((item) => ({ value: item.id, label: item.name }))
}

/**
 * The add/edit dialog. Mount it only while open: its fields start from the
 * `server` it was mounted with.
 */
export function AccessServerFormDialog({
  server,
  config,
  lookups,
  onClose,
  onSaved,
}: AccessServerFormDialogProps): React.ReactElement {
  const [form, setForm] = useState<AccessServerFormState>(() =>
    server ? formFromServer(server, config) : blankForm(config),
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setField = <K extends keyof AccessServerFormState>(key: K, value: AccessServerFormState[K]) =>
    setForm((previous) => ({ ...previous, [key]: value }))
  const text = (key: 'hostname' | 'port' | 'webPort' | 'sshUser' | 'installHome' | 'domains' | 'ipRanges') =>
    (event: InputChange) => setField(key, event.target.value)

  const submit = async () => {
    const problem = validateForm(form)
    if (problem) {
      setError(problem)
      return
    }
    setIsSubmitting(true)
    setError(null)
    try {
      const input = toInventoryInput(form, config)
      if (server) {
        await updateInventoryItem(server.id, input)
      } else {
        const tool = await resolveTool(config.appName)
        if (!tool) {
          throw new Error(
            `No "${config.appName}" tool found for your organization — make sure the app is installed before adding access servers.`,
          )
        }
        await addInventoryItem({ ...input, toolId: tool.id })
      }
      await onSaved()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setIsSubmitting(false)
    }
  }

  // FormDialog refocuses its first field whenever these callbacks change
  // identity, so both stay stable while the user types.
  const submitRef = useRef(submit)
  submitRef.current = submit
  const handleSubmit = useCallback(() => submitRef.current(), [])
  const busyRef = useRef(isSubmitting)
  busyRef.current = isSubmitting
  const handleClose = useCallback(() => {
    if (!busyRef.current) onClose()
  }, [onClose])

  const { webUi, installHome } = config
  const environmentOptions: SelectOption[] = [
    { value: '', label: lookups.environments.length ? '— Select environment —' : '— No environments —' },
    ...named(lookups.environments),
  ]

  const sshUser = (
    <Input
      label="SSH user"
      value={form.sshUser}
      onChange={text('sshUser')}
      placeholder={config.defaultSshUser}
      helperText={`OS login user for SSH over the tailnet (e.g. root, ubuntu) — not the ${config.productName} connection user.`}
      fullWidth
      spellCheck={false}
      autoComplete="off"
    />
  )

  return (
    <FormDialog
      isOpen
      onClose={handleClose}
      title={server ? `Edit "${server.hostname}"` : 'Add access server'}
      description={config.copy.formDescription}
      onSubmit={handleSubmit}
      submitText={server ? 'Save changes' : 'Add access server'}
      isSubmitting={isSubmitting}
      submitDisabled={!form.hostname.trim() || !form.environmentId}
      error={error}
      size={config.formDialogSize}
    >
      <div style={STACK}>
        {lookups.environments.length === 0 && <EnvironmentRequiredNotice subject="access server" />}
        <div style={columns(webUi ? '2fr 1fr 1fr' : '2fr 1fr')}>
          <Input
            label="Hostname"
            value={form.hostname}
            onChange={text('hostname')}
            placeholder={config.hostnamePlaceholder}
            fullWidth
            autoFocus
            required
            spellCheck={false}
            autoComplete="off"
          />
          <Input
            label="Management port"
            value={form.port}
            onChange={text('port')}
            placeholder={config.defaultPort}
            inputMode="numeric"
            fullWidth
          />
          {webUi && (
            <Input
              label="Web UI port"
              value={form.webPort}
              onChange={text('webPort')}
              placeholder={webUi.defaultPort}
              inputMode="numeric"
              fullWidth
            />
          )}
        </div>
        {installHome ? (
          <div style={columns('1fr 1fr')}>
            {sshUser}
            <Input
              label={installHome.label}
              value={form.installHome}
              onChange={text('installHome')}
              placeholder={installHome.placeholder}
              helperText={installHome.helperText}
              fullWidth
              spellCheck={false}
              autoComplete="off"
            />
          </div>
        ) : (
          sshUser
        )}
        <Select
          label="Environment"
          options={environmentOptions}
          value={form.environmentId}
          onChange={(value: string) => setField('environmentId', value)}
          helperText="The deployment scope this server belongs to — configs deploy here per environment. Manage under Environments."
          fullWidth
        />
        <MultiSelect
          label="Type"
          options={config.serverTypes}
          value={form.type}
          onChange={(values: string[]) => setField('type', values)}
          placeholder="Select one or more roles"
          helperText={config.copy.typeHelper}
          fullWidth
        />
        <Input
          label="Domains (optional)"
          value={form.domains}
          onChange={text('domains')}
          placeholder="comma-separated DNS names, e.g. server1.corp.example.com"
          fullWidth
          spellCheck={false}
          autoComplete="off"
        />
        <Input
          label="IP ranges (optional)"
          value={form.ipRanges}
          onChange={text('ipRanges')}
          placeholder="comma-separated IP/CIDR, e.g. 10.0.1.0/24"
          fullWidth
          spellCheck={false}
          autoComplete="off"
        />
        <Select
          label="Connection"
          options={[NONE_OPTION, ...named(lookups.connections)]}
          value={form.credentialId}
          onChange={(value: string) => setField('credentialId', value)}
          helperText="The connection (credential) used to reach this server. Manage under Settings → Connections."
          fullWidth
        />
        <Select
          label="Connectivity (ZTNA)"
          options={[NONE_OPTION, ...named(lookups.providers)]}
          value={form.connectivityProviderId}
          onChange={(value: string) => setField('connectivityProviderId', value)}
          helperText="The Zero-Trust provider this server is reached through. Manage under Settings → Connectivity."
          fullWidth
        />
      </div>
    </FormDialog>
  )
}
