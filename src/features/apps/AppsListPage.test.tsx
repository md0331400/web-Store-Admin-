import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { mockApi } from '../../mock/adapter'
import { KOTHA_BOLBO_KEY, loginMock, renderAppsRoutes } from './test-utils'

describe('AppsListPage', () => {
  beforeEach(async () => {
    await loginMock()
  })

  it('lists all 11 mock apps with downloads and pagination', async () => {
    renderAppsRoutes('/apps')
    expect(await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('11 apps · 396 total downloads')).toBeInTheDocument()
    // 10 per page → page 1 shows 10 rows + header.
    expect(screen.getAllByRole('row')).toHaveLength(11)
    expect(screen.getByText('Showing 1–10 of 11')).toBeInTheDocument()
    expect(screen.getByText('248')).toBeInTheDocument()
  })

  it('labels the published filter as applied locally (M-2)', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    expect(
      screen.getByText(/Published filter is applied locally — the backend ignores it/),
    ).toBeInTheDocument()
  })

  it('searches by name', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Search apps by name or package'), {
      target: { value: 'kotha' },
    })
    // Debounced refetch: wait for the filtered pagination summary first.
    expect(await screen.findByText('Showing 1–1 of 1', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('Kotha Bolbo')).toBeInTheDocument()
    expect(screen.queryByText('Sam Calculator')).not.toBeInTheDocument()
  })

  it('searches by package name', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Search apps by name or package'), {
      target: { value: 'com.amisayem.qrsscanner' },
    })
    expect(await screen.findByText('Showing 1–1 of 1', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('Qr SScanner')).toBeInTheDocument()
    expect(screen.queryByText('Kotha Bolbo')).not.toBeInTheDocument()
  })

  it('filters by category client-side', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'Games' } })
    expect(await screen.findByText('Samva Online Tic Tac Toe', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByText('Kotha Bolbo')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 1–1 of 1')).toBeInTheDocument()
  })

  it('filters unpublished client-side (all mock apps are published)', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Filter by published status'), {
      target: { value: 'false' },
    })
    expect(await screen.findByText('No apps match these filters', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()
  })

  it('sorts by most downloads with Kotha Bolbo first', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Sort apps'), { target: { value: 'downloads' } })
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('Kotha Bolbo')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Kitsune Mask')).toBeInTheDocument()
  })

  it('paginates to page 2', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText('Showing 11–11 of 11', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('shows a 401 error state with a sign-in link when the session is missing', async () => {
    mockApi.controls.reset()
    mockApi.controls.setLatency(0)
    sessionStorage.clear()
    renderAppsRoutes('/apps')
    expect(
      await screen.findByText('Invalid credentials. Check the identifier and password.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'sign in again' })).toHaveAttribute('href', '/login')
  })

  it('toasts on a failed refresh and keeps the stale table', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    // Arm a failure for the next call (the Refresh button's listApps call).
    mockApi.controls.failNext(500, 'mock-error')
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }))
    expect(await screen.findByText('Simulated mock error.', {}, { timeout: 3000 })).toBeInTheDocument()
    // The stale table stays visible; a retry reloads it.
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }))
    expect(await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('links each app to its detail page', async () => {
    renderAppsRoutes('/apps')
    await screen.findByText('Kotha Bolbo', {}, { timeout: 3000 })
    const link = screen.getByRole('link', { name: 'Kotha Bolbo' })
    expect(link.getAttribute('href')).toBe(`/apps/${KOTHA_BOLBO_KEY}`)
  })
})
