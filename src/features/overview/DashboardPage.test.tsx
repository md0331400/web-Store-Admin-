// Dashboard (Overview) module tests — run against the mock adapter with a
// real mock session (login + TOTP), the same way the app runs in mock mode.
// Values asserted here are the mock dataset's documented counts (11 apps /
// 396 downloads / 18 users / 4 open reports / 581 ad impressions).

import { act } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'
import { computeAverageRating } from './StatCards'
import { AuthProvider } from '../../state/auth'
import { ToastProvider } from '../../state/toast'
import { api } from '../../api'
import { mockApi } from '../../mock/adapter'
import { storeToken } from '../../api/client'
import { ApiError } from '../../lib/errors'
import type { AppAdmin } from '../../api/types'

async function loginMockAdmin(): Promise<void> {
  const challenge = await mockApi.login('admin1', 'admin123')
  const session = await mockApi.verifyTotp(challenge.challengeToken, '123456')
  storeToken(session.sessionToken)
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>
          <DashboardPage />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

/** The big number of the stat card with the given label. */
function statValue(label: string): string | undefined {
  const card = screen.getByText(label).closest('.stat-card')
  return card?.querySelector('.stat-card__value')?.textContent ?? undefined
}

describe('DashboardPage', () => {
  beforeEach(async () => {
    mockApi.controls.reset()
    mockApi.controls.setLatency(0)
    sessionStorage.clear()
    vi.restoreAllMocks()
    await loginMockAdmin()
  })

  afterEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('shows the mock badge and the sample-data note', async () => {
    renderPage()
    await screen.findByText('Total apps')
    expect(screen.getByText('Mock data')).toBeInTheDocument()
    expect(screen.getByText(/Sample data — not production/)).toBeInTheDocument()
  })

  it('shows the six stat cards from G1 with the derived rating and open-report count', async () => {
    renderPage()
    await screen.findByText('Total apps')
    expect(statValue('Total apps')).toBe('11')
    expect(statValue('Total users')).toBe('18')
    expect(statValue('Total downloads')).toBe('396')
    expect(statValue('Average rating')).toBe('3.3 (3)')
    expect(statValue('Open reports')).toBe('4')
    expect(statValue('Total visitors')).toBe('6')
  })

  it('shows traffic by source, downloads by source and conversion', async () => {
    renderPage()
    await screen.findByText('Views by source')
    expect(screen.getByText('Downloads by source')).toBeInTheDocument()
    expect(screen.getByText(/243 visits/)).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Conversion by traffic source' })
    expect(within(table).getByText('Direct')).toBeInTheDocument()
    expect(within(table).getByText('6.1%')).toBeInTheDocument()
    expect(within(table).getByText('Facebook')).toBeInTheDocument()
  })

  it('refetches traffic and ad stats when the range changes', async () => {
    const trafficSpy = vi.spyOn(api, 'getTraffic')
    const adSpy = vi.spyOn(api, 'getAdStats')
    renderPage()
    await screen.findByText('Views by source')
    expect(trafficSpy).toHaveBeenCalledWith('30d')
    expect(adSpy).toHaveBeenCalledWith('30d')
    fireEvent.click(screen.getByRole('button', { name: '7 days' }))
    await waitFor(() => expect(trafficSpy).toHaveBeenCalledWith('7d'))
    expect(adSpy).toHaveBeenCalledWith('7d')
  })

  it('shows ad performance from G6g and notes that clicks/CTR are unavailable', async () => {
    renderPage()
    // 'Impressions per day' only renders once the ad-stats data has loaded.
    await screen.findByText('Impressions per day')
    expect(screen.getByText(/581 total impressions/)).toBeInTheDocument()
    expect(screen.getByText('floating')).toBeInTheDocument()
    expect(screen.getByText('336')).toBeInTheDocument()
    expect(screen.getByText(/clicks and CTR are not available/)).toBeInTheDocument()
  })

  it('shows recent audit activity with a link to the audit log', async () => {
    renderPage()
    const denied = await screen.findAllByText('admin.access.denied')
    expect(denied).toHaveLength(6)
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/audit')
  })

  it('shows quick links to Applications, Users and Reports', async () => {
    renderPage()
    await screen.findByText('Quick links')
    expect(screen.getByRole('link', { name: 'Applications' })).toHaveAttribute('href', '/apps')
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('href', '/users')
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveAttribute('href', '/reports')
  })

  it('shows the stats error state with retry and recovers', async () => {
    // Fail the dashboard call itself (not the session check, which runs
    // first) so the stats section lands in its error state.
    vi.spyOn(api, 'getDashboard').mockRejectedValueOnce(
      new ApiError(500, 'mock-error', 'Simulated mock error.'),
    )
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Simulated mock error.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await screen.findByText('Total apps')
    expect(statValue('Total apps')).toBe('11')
  })

  it('manual refresh refetches the dashboard', async () => {
    const spy = vi.spyOn(api, 'getDashboard')
    renderPage()
    await screen.findByText('Total apps')
    expect(spy).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
  })

  it('polls G1 every 60 s while visible and skips ticks while hidden', async () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval')
    const dashboardSpy = vi.spyOn(api, 'getDashboard')
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    try {
      renderPage()
      await screen.findByText('Total apps')
      const tick = setIntervalSpy.mock.calls.find((c) => c[1] === 60000)?.[0] as
        | (() => void)
        | undefined
      expect(tick).toBeDefined()
      const callsAfterLoad = dashboardSpy.mock.calls.length
      await act(async () => {
        tick?.()
      })
      expect(dashboardSpy.mock.calls.length).toBe(callsAfterLoad + 1)
      // Hidden tab: the tick must not refetch.
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      await act(async () => {
        tick?.()
      })
      expect(dashboardSpy.mock.calls.length).toBe(callsAfterLoad + 1)
    } finally {
      delete (document as unknown as Record<string, unknown>).visibilityState
    }
  })

  it('shows empty states when the API returns no data', async () => {
    vi.spyOn(api, 'listAudit').mockResolvedValue({
      items: [],
      meta: { count: 0, limit: 8, nextCursor: null },
    })
    vi.spyOn(api, 'getAdStats').mockResolvedValue({
      total: 0,
      leaders: [],
      perSlot: [],
      daily: [],
      range: '30d',
    })
    renderPage()
    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
    expect(screen.getByText('No ad impressions in this range')).toBeInTheDocument()
  })
})

describe('computeAverageRating', () => {
  const app = (average: number | null, count: number): AppAdmin =>
    ({ rating: { average, count } }) as AppAdmin

  it('weights by review count and ignores unrated apps', () => {
    expect(
      computeAverageRating([app(5, 2), app(3, 2), app(null, 0)]),
    ).toEqual({ average: 4, reviews: 4 })
  })

  it('returns null when nothing is rated', () => {
    expect(computeAverageRating([app(null, 0)])).toEqual({ average: null, reviews: 0 })
    expect(computeAverageRating([])).toEqual({ average: null, reviews: 0 })
  })
})
