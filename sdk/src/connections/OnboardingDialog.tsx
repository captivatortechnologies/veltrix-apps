import React from 'react'
import type { EnvironmentRef } from '../client'
import { Input, Select, FormDialog } from '../ui'
import { EnvironmentRequiredNotice } from './EnvironmentRequiredNotice'
import { environmentSelectOptions, humanizeKey } from './connectionUtils'
import type { ConnectionOnboardingController } from './useConnectionOnboarding'

interface OnboardingDialogProps {
  controller: ConnectionOnboardingController
  environments: EnvironmentRef[]
  namePlaceholder: string
}

/** The "Connect …" dialog: names the connection before the provider's sign-in page. */
export function OnboardingDialog({ controller, environments, namePlaceholder }: OnboardingDialogProps) {
  const descriptor = controller.active
  if (!descriptor) return null

  return (
    <FormDialog
      isOpen={controller.isOpen}
      onClose={controller.close}
      title={descriptor.label}
      description={
        descriptor.description ??
        (descriptor.brokered
          ? "You'll approve this on your provider's sign-in page — no secret is entered or stored here."
          : "You'll authorize this on your provider's sign-in page.")
      }
      onSubmit={controller.submit}
      submitText="Continue"
      isSubmitting={controller.submitting}
      submitDisabled={
        !controller.name.trim() || !controller.environmentId ||
        descriptor.requiredSettings.some(key => !controller.settings[key]?.trim())
      }
      error={controller.error}
      size="md"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {environments.length === 0 && <EnvironmentRequiredNotice />}
        <Input
          label="Name"
          value={controller.name}
          onChange={(e) => controller.setName(e.target.value)}
          placeholder={namePlaceholder}
          fullWidth
          autoFocus
          spellCheck={false}
          autoComplete="off"
        />
        <Select
          label="Environment"
          options={environmentSelectOptions(environments)}
          value={controller.environmentId}
          onChange={controller.setEnvironmentId}
          helperText="The deployment scope this connection belongs to."
          fullWidth
        />
        {descriptor.requiredSettings.map((key) => (
          <Input
            key={key}
            label={descriptor.requiredSettingLabels?.[key] ?? humanizeKey(key)}
            value={controller.settings[key] ?? ''}
            onChange={(e) => controller.setSetting(key, e.target.value)}
            fullWidth
            spellCheck={false}
            autoComplete="off"
          />
        ))}
      </div>
    </FormDialog>
  )
}
