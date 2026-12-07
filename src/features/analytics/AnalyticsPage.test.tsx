import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderPage, setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { mockApi } from '../../mock/adapter'
import { AnalyticsPage } from './AnalyticsPage'

describe('AnalyticsPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => {
    teardownMockAuth()
    vi.restoreAllMocks()
  })

  it('renders traffic aggregates, charts, conversion, and top apps', async () => {
    renderPage(<AnalyticsPage />, ['/analytics'])
    expect(await screen.findByText('Visits by source')).toBeInTheDocument()
    expect(screen.getAllByText('Visits')).toHaveLength(2)
    expect(screen.getAllByText('243')).toHaveLength(2)
    expect(screen.getByText('396')).toBeInTheDocument()
    expect(screen.getAllByText('18')).toHaveLength(2)
    expect(screen.getByText('7.4%')).toBeInTheDocument()
    expect(screen.getByText('Visits by source')).toBeInTheDocument()
    expect(screen.getByText('Daily ad impressions')).toBeInTheDocument()
    expect(screen.getAllByText('Direct')).toHaveLength(3)
    expect(screen.getByText('Kotha Bolbo')).toBeInTheDocument()
    expect(screen.getByText(/best-effort/i)).toBeInTheDocument()
    expect(screen.getByText(/preset ranges/i)).toBeInTheDocument()
  })

  it('reloads when the range changes', async () => {
    renderPage(<AnalyticsPage />, ['/analytics'])
    await screen.findByText('Visits by source')
    fireEvent.change(screen.getByLabelText('Date range'), { target: { value: '7d' } })
    expect(await screen.findByText('Visits by source')).toBeInTheDocument()
    expect(screen.getAllByText('243')).toHaveLength(2)
  })

  it('shows an error state with retry when the traffic call fails', async () => {
    mockApi.controls.failNext(500, 'mock-error')
    renderPage(<AnalyticsPage />, ['/analytics'])
    expect(await screen.findByText('Simulated mock error.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Visits by source')).toBeInTheDocument()
    expect(screen.getAllByText('243')).toHaveLength(2)
  })
})
