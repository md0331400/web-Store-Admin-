import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { KOTHA_BOLBO_KEY, loginMock, renderAppsRoutes } from './test-utils'

describe('AppDetailPage', () => {
  beforeEach(async () => {
    await loginMock()
  })

  it('shows the full record: package, versions, downloads, rating, reviews', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}`)
    expect(await screen.findByRole('heading', { name: /Kotha Bolbo/ }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('com.amisayem.kothabolbo')).toBeInTheDocument()
    expect(screen.getByText('1.0.0 (code 1)')).toBeInTheDocument()
    expect(screen.getByText('248')).toBeInTheDocument()
    expect(screen.getByText('3.3 (3)')).toBeInTheDocument()
    expect(screen.getByText('Reviews (3)')).toBeInTheDocument()
    expect(screen.getByText(/Talk Freely/)).toBeInTheDocument()
    expect(screen.getByText('kotha-bolbo')).toBeInTheDocument()
    // Kotha Bolbo has 5 screenshots + a main image.
    expect(screen.getAllByAltText(/screenshot/).length).toBe(5)
  })

  it('shows an error state for an unknown app', async () => {
    renderAppsRoutes('/apps/-does-not-exist')
    expect(await screen.findByText('App not found.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to Applications/ })).toBeInTheDocument()
  })

  it('unpublishes then publishes again, with toasts', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}`)
    await screen.findByRole('heading', { name: /Kotha Bolbo/ }, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }))
    expect(await screen.findByText('Kotha Bolbo unpublished.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(await screen.findByText('Unpublished', {}, { timeout: 3000 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('Kotha Bolbo published.', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('unfeatures a featured app', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}`)
    await screen.findByRole('heading', { name: /Kotha Bolbo/ }, { timeout: 3000 })
    expect(screen.getByText('Featured')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Unfeature' }))
    expect(await screen.findByText('Kotha Bolbo unfeatured.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByText('Featured')).not.toBeInTheDocument()
  })

  it('delete requires typing the exact app name, then navigates to the list', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}`)
    await screen.findByRole('heading', { name: /Kotha Bolbo/ }, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', {}, { timeout: 3000 })
    expect(dialog).toHaveTextContent('permanently deletes')
    expect(dialog).toHaveTextContent('248 downloads')
    expect(dialog).toHaveTextContent('no delete-and-recreate path')
    const confirm = screen.getByRole('button', { name: 'Delete app' })
    expect(confirm).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Type "Kotha Bolbo" to confirm/), {
      target: { value: 'Kotha' },
    })
    expect(confirm).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Type "Kotha Bolbo" to confirm/), {
      target: { value: 'Kotha Bolbo' },
    })
    expect(confirm).not.toBeDisabled()
    fireEvent.click(confirm)
    expect(await screen.findByText('Kotha Bolbo deleted.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(
      await screen.findByText('Mock: no real change was made — only the local mock data changed.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    // Navigated back to /apps; the deleted app is gone from the list.
    expect(await screen.findByText('10 apps · 148 total downloads', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Kotha Bolbo' })).not.toBeInTheDocument()
  })

  it('delete can be cancelled without deleting', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}`)
    await screen.findByRole('heading', { name: /Kotha Bolbo/ }, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await screen.findByRole('dialog', {}, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Kotha Bolbo/ })).toBeInTheDocument()
  })
})
