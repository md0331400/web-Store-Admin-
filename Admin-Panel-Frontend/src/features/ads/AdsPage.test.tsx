import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderPage, setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { AdsPage } from './AdsPage'

describe('AdsPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => teardownMockAuth())

  it('lists the mock ads with impressions and the M-3 pagination note', async () => {
    renderPage(<AdsPage />, ['/ads'])
    expect(await screen.findByText('Total impressions')).toBeInTheDocument()
    expect(screen.getByText('581')).toBeInTheDocument()
    expect(screen.getAllByText('Social Bar (effectivecpmnetwork)')).toHaveLength(2)
    expect(screen.getByText('nextCursor')).toBeInTheDocument()
    expect(screen.getByText(/caps at 200 ads/i)).toBeInTheDocument()
  })

  it('filters by slot client-side', async () => {
    renderPage(<AdsPage />, ['/ads'])
    await screen.findByText('Total impressions')
    fireEvent.change(screen.getByLabelText('Filter by slot'), { target: { value: 'floating' } })
    await waitFor(() => {
      expect(screen.getAllByText('Social Bar (effectivecpmnetwork)')).toHaveLength(1)
    })
  })

  it('shows ad code as escaped text in a modal, never as a link', async () => {
    renderPage(<AdsPage />, ['/ads'])
    await screen.findByText('Total impressions')
    fireEvent.click(screen.getAllByText('Code')[0])
    expect(await screen.findByText(/shown as escaped text only/i)).toBeInTheDocument()
    expect(screen.getByText(/effectivecpmnetwork\.com/, { exact: false })).toBeInTheDocument()
    expect(document.querySelector('pre.code-block')).toHaveTextContent('effectivecpmnetwork.com')
  })

  it('disables an ad via G6d and shows a toast', async () => {
    renderPage(<AdsPage />, ['/ads'])
    await screen.findByText('Total impressions')
    fireEvent.click(screen.getAllByText('Disable')[0])
    expect(await screen.findByText(/disabled\./i)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText('Enable')).toHaveLength(1)
    })
  })

  it('deletes an ad after confirmation', async () => {
    renderPage(<AdsPage />, ['/ads'])
    await screen.findByText('Total impressions')
    fireEvent.click(screen.getAllByText('Delete')[0])
    expect(await screen.findByText(/Delete the ad/i)).toBeInTheDocument()
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete ad' }))
    expect(await screen.findByText(/Ad "Social Bar \(effectivecpmnetwork\)" deleted\./)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText('Social Bar (effectivecpmnetwork)')).toHaveLength(1)
    })
  })
})
