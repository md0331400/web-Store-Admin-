import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../../state/auth'
import { ToastProvider } from '../../state/toast'
import { setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { VisitorDetailPage } from './VisitorDetailPage'

function renderDetail(key: string) {
  return render(
    <MemoryRouter initialEntries={[`/visitors/${key}`]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/visitors/:key" element={<VisitorDetailPage />} />
            <Route path="/visitors" element={<div>Visitors list page</div>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('VisitorDetailPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => teardownMockAuth())

  it('shows masked fields and visit history, with deletes gated', async () => {
    renderDetail('-Ov1aB2cD3eF4gH5iJ6k')
    expect(await screen.findByText('Visitor (masked)')).toBeInTheDocument()
    expect(screen.getByText('A***')).toBeInTheDocument()
    expect(screen.getByText('a***@example.com')).toBeInTheDocument()
    expect(screen.getByText('/app/kotha-bolbo')).toBeInTheDocument()
    expect(screen.getByText('3 recorded visits')).toBeInTheDocument()
    expect(screen.getByText(/analytics:write/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete history' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete visitor' })).toBeDisabled()
  })

  it('shows an error state for an unknown visitor', async () => {
    renderDetail('-unknown-key')
    expect(await screen.findByText('Visitor not found.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
