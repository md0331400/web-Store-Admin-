import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../../state/auth'
import { ToastProvider } from '../../state/toast'
import { setupMockAuth, teardownMockAuth, TestToasts } from '../common/test-utils'
import { AdFormPage } from './AdFormPage'

function renderForm(initialEntries: string[]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/ads/new" element={<AdFormPage />} />
            <Route path="/ads/:key/edit" element={<AdFormPage />} />
            <Route path="/ads" element={<div>Ads list page</div>} />
          </Routes>
          <TestToasts />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('AdFormPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => teardownMockAuth())

  it('validates required fields before submitting', async () => {
    renderForm(['/ads/new'])
    fireEvent.click(await screen.findByRole('button', { name: 'Create ad' }))
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Ad code is required.')).toBeInTheDocument()
    expect(screen.getByText('Choose at least one placement slot.')).toBeInTheDocument()
  })

  it('rejects ad code over 20,000 characters', async () => {
    renderForm(['/ads/new'])
    fireEvent.change(screen.getByLabelText(/Ad code/), { target: { value: 'x'.repeat(20001) } })
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Too long' } })
    fireEvent.click(screen.getByLabelText('home_top'))
    fireEvent.click(await screen.findByRole('button', { name: 'Create ad' }))
    expect(await screen.findByText(/Ad code is too long \(max 20000 characters\)\./)).toBeInTheDocument()
  })

  it('creates an ad and navigates back to the list', async () => {
    renderForm(['/ads/new'])
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Test Banner' } })
    fireEvent.change(screen.getByLabelText(/Ad code/), {
      target: { value: '<script src="https://example.com/ad.js"></script>' },
    })
    fireEvent.click(screen.getByLabelText('home_top'))
    fireEvent.click(screen.getByLabelText('floating'))
    fireEvent.click(await screen.findByRole('button', { name: 'Create ad' }))
    expect(await screen.findByText('Ads list page')).toBeInTheDocument()
    expect(await screen.findByText(/Ad "Test Banner" created\./)).toBeInTheDocument()
  })

  it('loads an existing ad for editing and saves changes', async () => {
    renderForm(['/ads/-P-ZRff4ogYfBgJWRXYp/edit'])
    const nameInput = (await screen.findByLabelText(/Name/)) as HTMLInputElement
    expect(nameInput.value).toBe('Social Bar (effectivecpmnetwork)')
    fireEvent.change(nameInput, { target: { value: 'Renamed Ad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Ads list page')).toBeInTheDocument()
    expect(await screen.findByText(/Ad "Renamed Ad" updated\./)).toBeInTheDocument()
  })

  it('shows a not-found error for an unknown ad key', async () => {
    renderForm(['/ads/-unknown-key/edit'])
    expect(await screen.findByText('Ad not found. It may have been deleted.')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
    })
  })
})
