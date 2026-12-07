import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { UsersListPage } from './UsersListPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from './testUtils'
import { mockApi } from '../../mock/adapter'

describe('UsersListPage (G3a)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('renders the masked user list', async () => {
    renderPage(<UsersListPage />)
    // Masked by the mock adapter: first initial + *** and masked email.
    await screen.findByText('m***@gmail.com')
    expect(screen.getAllByText('M***').length).toBeGreaterThan(0)
    expect(screen.getByText('Showing 1–18 of 18')).toBeInTheDocument()
    expect(screen.getByText(/masked \(G3a\)/)).toBeInTheDocument()
  })

  it('searches by name', async () => {
    renderPage(<UsersListPage />)
    await screen.findByText('m***@gmail.com')
    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'Yeasin' } })
    await waitFor(() => expect(screen.getByText('Showing 1–1 of 1')).toBeInTheDocument())
    expect(screen.getByText('Y***')).toBeInTheDocument()
  })

  it('filters blocked users client-side and labels the M-2 defect', async () => {
    renderPage(<UsersListPage />)
    await screen.findByText('m***@gmail.com')
    fireEvent.change(screen.getByLabelText('Blocked filter'), { target: { value: 'blocked' } })
    await waitFor(() => expect(screen.getByText('Showing 1–1 of 1')).toBeInTheDocument())
    expect(screen.getByText('J***')).toBeInTheDocument()
    expect(screen.getByText(/Blocked filter is applied client-side/)).toBeInTheDocument()
    expect(screen.getByText(/defect M-2/)).toBeInTheDocument()
  })

  it('shows an empty state when nothing matches', async () => {
    renderPage(<UsersListPage />)
    await screen.findByText('m***@gmail.com')
    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'zzz-no-such-user' } })
    await waitFor(() => expect(screen.getByText('No users found')).toBeInTheDocument())
  })

  it('shows an error state with retry when the list fails', async () => {
    mockApi.controls.failNext(500, 'mock-error')
    renderPage(<UsersListPage />)
    expect(await screen.findByText('Simulated mock error.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByText('m***@gmail.com')).toBeInTheDocument())
  })

  it('links to the user detail page', async () => {
    renderPage(
      <Routes>
        <Route path="/users" element={<UsersListPage />} />
        <Route path="/users/:key" element={<div>detail page</div>} />
      </Routes>,
      '/users',
    )
    await screen.findByText('m***@gmail.com')
    fireEvent.click(screen.getAllByText('M***')[0])
    expect(await screen.findByText('detail page')).toBeInTheDocument()
  })
})
