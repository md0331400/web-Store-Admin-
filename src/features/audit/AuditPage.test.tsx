import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderPage, setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { AuditPage } from './AuditPage'

describe('AuditPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => teardownMockAuth())

  it('lists audit entries newest first with the append-only notice', async () => {
    renderPage(<AuditPage />, ['/audit'])
    expect((await screen.findAllByText('admin.access.denied'))).toHaveLength(6)
    expect(screen.getByText(/append-only and can never be cleared/i)).toBeInTheDocument()
    expect(screen.getByText(/deliberately not wired/i)).toBeInTheDocument()
    expect(screen.getByText(/Coverage is incomplete/i)).toBeInTheDocument()
    // No clear-all / delete-all control exists anywhere on the page.
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /delete all/i })).not.toBeInTheDocument()
    expect(screen.getByText(/15 entries/)).toBeInTheDocument()
  })

  it('filters by action', async () => {
    renderPage(<AuditPage />, ['/audit'])
    await screen.findAllByText('admin.access.denied')
    fireEvent.change(screen.getByLabelText('Filter by action'), { target: { value: 'Admin Login' } })
    await waitFor(() => {
      expect(screen.queryByText('admin.access.denied')).not.toBeInTheDocument()
    })
    expect(screen.getAllByText(/Admin Login/).length).toBeGreaterThan(0)
  })

  it('opens an entry detail modal', async () => {
    renderPage(<AuditPage />, ['/audit'])
    await screen.findAllByText('admin.access.denied')
    const row = screen.getAllByText('admin.access.denied')[0].closest('tr')
    expect(row).not.toBeNull()
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Details' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Audit entry — admin\.access\.denied/)).toBeInTheDocument()
    expect(within(dialog).getByText('rate-limit-store-unavailable')).toBeInTheDocument()
    expect(within(dialog).getByText(/req_OcS0LSc59VZsAg/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByText(/Audit entry — admin\.access\.denied/)).not.toBeInTheDocument()
    })
  })

  it('shows an empty state for a filter with no matches', async () => {
    renderPage(<AuditPage />, ['/audit'])
    await screen.findAllByText('admin.access.denied')
    fireEvent.change(screen.getByLabelText('Filter by action'), { target: { value: 'no-such-action-xyz' } })
    expect(await screen.findByText('No audit entries')).toBeInTheDocument()
  })
})
