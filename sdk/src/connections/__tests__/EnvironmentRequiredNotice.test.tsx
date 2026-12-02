import React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { EnvironmentRequiredNotice } from '../EnvironmentRequiredNotice'

describe('EnvironmentRequiredNotice', () => {
  it('explains the prerequisite and links to where environments are created', () => {
    render(<EnvironmentRequiredNotice />)

    expect(screen.getByText('Create an environment first')).toBeTruthy()
    expect(screen.getByText(/Every connection belongs to an environment/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to Environments' }).getAttribute('href')).toBe('/environments')
  })

  it('names the thing being created', () => {
    render(<EnvironmentRequiredNotice subject="access server" />)

    expect(screen.getByText(/come back to add this access server/)).toBeTruthy()
  })
})
