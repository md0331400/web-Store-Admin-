import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { LogoutPage } from './LogoutPage'
import { LoginPage } from '../auth/LoginPage'
import { renderPage, resetMock, seedSession } from '../auth/test-utils'

describe('LogoutPage (F4)', () => {
  beforeEach(() => {
    resetMock()
  })

  async function renderLogout() {
    await seedSession()
    renderPage(<LogoutPage />, '/logout', {
      extraRoutes: [
        { path: '/login', element: <LoginPage /> },
        { path: '/overview', element: <div>Overview page</div> },
      ],
    })
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Log out' })).toBeInTheDocument()
    })
    await waitFor(() => {
      expect(screen.getByText(/confirm log out/i)).toBeInTheDocument()
    })
  }

  it('explains the default (revoke all devices) and logs out to /login', async () => {
    await renderLogout()

    const checkbox = screen.getByLabelText(/revoke all sessions on all devices/i) as HTMLInputElement
    expect(checkbox.checked).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /^log out$/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^sign in$/i })).toBeInTheDocument()
    })
    expect(screen.getByText(/all sessions for this admin were revoked/i)).toBeInTheDocument()
    // The session token is gone — a reload would land anonymous.
    expect(sessionStorage.getItem('sw-admin-session')).toBeNull()
  })

  it('lets the admin uncheck revoke-all and logs out of this browser only', async () => {
    await renderLogout()

    fireEvent.click(screen.getByLabelText(/revoke all sessions on all devices/i))
    fireEvent.click(screen.getByRole('button', { name: /^log out$/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^sign in$/i })).toBeInTheDocument()
    })
    expect(screen.getByText(/signed out of this browser/i)).toBeInTheDocument()
  })

  it('cancels back to the overview without logging out', async () => {
    await renderLogout()

    fireEvent.click(screen.getByRole('button', { name: /stay signed in/i }))

    await waitFor(() => {
      expect(screen.getByText('Overview page')).toBeInTheDocument()
    })
    expect(sessionStorage.getItem('sw-admin-session')).not.toBeNull()
  })
})
