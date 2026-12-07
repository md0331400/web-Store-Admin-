import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { ReportsPage } from './ReportsPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from '../users/testUtils'

describe('ReportsPage (G5a)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('renders the report list with status counts', async () => {
    renderPage(<ReportsPage />)
    expect(await screen.findByText('Kotha Bolbo Messager')).toBeInTheDocument()
    expect(screen.getByText('4 open')).toBeInTheDocument()
    expect(screen.getByText('2 resolved')).toBeInTheDocument()
    expect(screen.getByText('Showing 1–6 of 6')).toBeInTheDocument()
    expect(screen.getByText(/reports are created automatically/)).toBeInTheDocument()
  })

  it('filters by status server-side', async () => {
    renderPage(<ReportsPage />)
    await screen.findByText('Kotha Bolbo Messager')
    fireEvent.change(screen.getByLabelText('Status filter'), { target: { value: 'resolved' } })
    await waitFor(() => expect(screen.getByText('Showing 1–2 of 2')).toBeInTheDocument())
    expect(screen.queryByText('Kotha Bolbo Messager')).not.toBeInTheDocument()
  })

  it('searches the loaded page', async () => {
    renderPage(<ReportsPage />)
    await screen.findByText('Kotha Bolbo Messager')
    fireEvent.change(screen.getByLabelText('Search reports'), { target: { value: 'Yeasin' } })
    await waitFor(() => expect(screen.getByText('Kotha Bolbo Messager')).toBeInTheDocument())
    // Only the Yeasin report stays on the loaded page.
    expect(screen.queryByText('Nirob')).not.toBeInTheDocument()
    expect(screen.getByText(/Search applies to the loaded page only/)).toBeInTheDocument()
  })

  it('shows an empty state when nothing matches', async () => {
    renderPage(<ReportsPage />)
    await screen.findByText('Kotha Bolbo Messager')
    fireEvent.change(screen.getByLabelText('Search reports'), { target: { value: 'zzz-no-report' } })
    await waitFor(() => expect(screen.getByText('No reports match the search')).toBeInTheDocument())
  })
})
