import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderPage, setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { VisitorsPage } from './VisitorsPage'

describe('VisitorsPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => teardownMockAuth())

  it('lists masked visitors and gates unmasked reads and deletes', async () => {
    renderPage(<VisitorsPage />, ['/visitors'])
    expect(await screen.findByText('A***')).toBeInTheDocument()
    expect(screen.getByText('a***@example.com')).toBeInTheDocument()
    expect(screen.getByText(/6 visitors/)).toBeInTheDocument()
    // Capability gating: controls are visible but disabled, with explanations.
    expect(screen.getByText(/analytics:read-unmasked/)).toBeInTheDocument()
    expect(screen.getByText(/analytics:write/)).toBeInTheDocument()
    const unmasked = screen.getByLabelText(/Show unmasked data/) as HTMLInputElement
    expect(unmasked.disabled).toBe(true)
    const deleteAll = screen.getByRole('button', { name: /Delete all visitors/ })
    expect(deleteAll).toBeDisabled()
    expect(screen.getByText(/legacy \/ frozen/i)).toBeInTheDocument()
  })

  it('filters by date and shows an empty state outside the range', async () => {
    renderPage(<VisitorsPage />, ['/visitors'])
    await screen.findByText('A***')
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-01-01' } })
    expect(await screen.findByText('No visitor records')).toBeInTheDocument()
    expect(screen.getByText(/legacy visitors node has no records/i)).toBeInTheDocument()
  })

  it('searches the loaded page client-side', async () => {
    renderPage(<VisitorsPage />, ['/visitors'])
    await screen.findByText('A***')
    fireEvent.change(screen.getByLabelText('Search visitors'), { target: { value: 'Pixel 8' } })
    await waitFor(() => {
      expect(screen.queryByText('A***')).not.toBeInTheDocument()
    })
    expect(screen.getByText('T***')).toBeInTheDocument()
  })
})
