import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { ReviewsPage } from './ReviewsPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from '../users/testUtils'

describe('ReviewsPage (G4a–G4b)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('renders the review list with the M-3 cap label and stats', async () => {
    renderPage(<ReviewsPage />)
    expect(await screen.findByText("It's a good app😊👌")).toBeInTheDocument()
    expect(screen.getByText(/Showing up to 200 most recent reviews/)).toBeInTheDocument()
    expect(screen.getByText(/backend pagination fix/)).toBeInTheDocument()
    expect(screen.getByText('Loaded reviews')).toBeInTheDocument()
    expect(screen.getByText(/Approve \/ hide \/ reply are not supported/)).toBeInTheDocument()
  })

  it('filters by rating', async () => {
    renderPage(<ReviewsPage />)
    await screen.findByText("It's a good app😊👌")
    fireEvent.change(screen.getByLabelText('Rating filter'), { target: { value: '1' } })
    await waitFor(() => expect(screen.getByText('1 review(s) loaded')).toBeInTheDocument())
    expect(screen.getByText('Akhon Muta muti valoi choltache update por dekhi ki hoy')).toBeInTheDocument()
    expect(screen.queryByText("It's a good app😊👌")).not.toBeInTheDocument()
  })

  it('filters by app', async () => {
    renderPage(<ReviewsPage />)
    await screen.findByText("It's a good app😊👌")
    const select = screen.getByLabelText('App filter')
    const kothaOption = [...select.querySelectorAll('option')].find((o) =>
      o.textContent?.includes('Kotha Bolbo'),
    )
    expect(kothaOption).toBeDefined()
    fireEvent.change(select, { target: { value: kothaOption?.value ?? '' } })
    await waitFor(() => expect(screen.getByText('3 review(s) loaded')).toBeInTheDocument())
  })

  it('searches review text', async () => {
    renderPage(<ReviewsPage />)
    await screen.findByText("It's a good app😊👌")
    fireEvent.change(screen.getByLabelText('Search reviews'), { target: { value: 'calculator' } })
    await waitFor(() => expect(screen.getByText('1 review(s) loaded')).toBeInTheDocument())
    expect(screen.getByText('Clean and fast. The best calculator I have used on my phone.')).toBeInTheDocument()
  })

  it('deletes a review via confirm dialog', async () => {
    renderPage(<ReviewsPage />)
    await screen.findByText("It's a good app😊👌")
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' })
    expect(deleteButtons.length).toBeGreaterThan(0)
    fireEvent.click(deleteButtons[0])
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('does not delete its auto-review report')
    fireEvent.click(screen.getByRole('button', { name: 'Delete review' }))
    await waitFor(() => expect(screen.getByText('Review deleted.')).toBeInTheDocument())
    await waitFor(() => expect(screen.getByText('6 review(s) loaded')).toBeInTheDocument())
  })

  it('shows an empty state when filters match nothing', async () => {
    renderPage(<ReviewsPage />)
    await screen.findByText("It's a good app😊👌")
    fireEvent.change(screen.getByLabelText('Search reviews'), { target: { value: 'zzz-no-review' } })
    await waitFor(() => expect(screen.getByText('No reviews found')).toBeInTheDocument())
  })
})
