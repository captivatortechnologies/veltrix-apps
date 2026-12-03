import React from 'react'
import type { EnvironmentRef } from '../client'
import { Input, Select, FormDialog } from '../ui'
import { EnvironmentRequiredNotice } from './EnvironmentRequiredNotice'
import { envTypeLabel, environmentSelectOptions } from './connectionUtils'
import type { ConnectionFormController } from './useConnectionForm'
import type { ConnectionFormLabels, SelectChoice } from './types'

interface ConnectionFormDialogProps {
  controller: ConnectionFormController
  environments: EnvironmentRef[]
  authTypes: SelectChoice[]
  labels: ConnectionFormLabels
}

/** The add/edit connection dialog. Secrets are write-only: set here, never read back. */
export function ConnectionFormDialog({ controller, environments, authTypes, labels }: ConnectionFormDialogProps) {
  const { form, editing, setField } = controller
  const isToken = form.authType === 'token'
  const usernameFieldLabel =
    isToken && labels.usernameOptionalForToken ? `${labels.usernameLabel} (optional)` : labels.usernameLabel

  // Dependent on the selected environment: the type(s) it's classified as. The
  // connection's creds can be scoped to one of them ("Any type" = all).
  const selectedEnvTypes = environments.find((e) => e.id === form.environmentId)?.environmentTypes ?? []
  const environmentTypeOptions = [
    { value: '', label: 'Any type' },
    ...selectedEnvTypes.map((t) => ({ value: t, label: envTypeLabel(t) })),
  ]

  return (
    <FormDialog
      isOpen={controller.isOpen}
      onClose={controller.close}
      title={editing ? `Edit connection "${editing.name}"` : 'Add connection'}
      description="Credentials this app authenticates with, plus the API endpoint they reach."
      onSubmit={controller.submit}
      submitText={editing ? 'Save changes' : 'Add connection'}
      isSubmitting={controller.submitting}
      submitDisabled={!form.name.trim() || !form.environmentId}
      error={controller.error}
      size="md"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {environments.length === 0 && <EnvironmentRequiredNotice />}
        <Input
          label="Name"
          value={form.name}
          onChange={(e) => setField('name', e.target.value)}
          placeholder={labels.namePlaceholder}
          fullWidth
          autoFocus
          spellCheck={false}
          autoComplete="off"
        />
        <Select
          label="Environment"
          options={environmentSelectOptions(environments)}
          value={form.environmentId}
          onChange={controller.selectEnvironment}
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
          placeholder={labels.endpointPlaceholder}
          helperText={labels.endpointHelper}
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
          placeholder={isToken ? labels.tokenUsernamePlaceholder : labels.passwordUsernamePlaceholder}
          fullWidth
          spellCheck={false}
          autoComplete="off"
        />
        <Input
          label={isToken ? labels.tokenLabel : 'Password'}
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
  )
}
