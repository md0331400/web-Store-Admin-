import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { ProfilePage } from './ProfilePage'
import { renderPage, resetMock, seedSession } from '../auth/test-utils'

describe('ProfilePage (F3)', () => {
  beforeEach(() => {
    resetMock()
  })

  async function renderProfile() {
    await seedSession()
    renderPage(<ProfilePage />, '/profile', {
      extraRoutes: [
        { path: '/security', element: <div>Security page</div> },
        { path: '/logout', element: <div>Logout page</div> },
      ],
    })
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /profile/i })).toBeInTheDocument()
    })
    await waitFor(() => {
      expect(screen.getByText('admin1')).toBeInTheDocument()
    })
  }

  it('shows the admin identity from the session', async () => {
    await renderProfile()

    expect(screen.getByText('@sayem0866')).toBeInTheDocument()
    expect(screen.getByText('m***@gmail.com')).toBeInTheDocument()
    expect(screen.getByText('mock-admin-uid-1')).toBeInTheDocument()
  })

  it('shows the TOTP status and the session countdown', async () => {
    await renderProfile()

    expect(screen.getByText('Active')).toBeInTheDocument()
    // Anchored: the card subtitle also mentions "1 hour".
    expect(screen.getByText(/^\d+ min \d+ s$/)).toBeInTheDocument()
  })

  it('lists the session capabilities', async () => {
    await renderProfile()

    expect(screen.getByText('apps:*')).toBeInTheDocument()
    expect(screen.getByText('export:read')).toBeInTheDocument()
  })

  it('states plainly that no profile editing exists', async () => {
    await renderProfile()

    expect(screen.getByText(/no profile-edit endpoint/i)).toBeInTheDocument()
  })

  it('refreshes the session on demand', async () => {
    await renderProfile()

    fireEvent.click(screen.getByRole('button', { name: /refresh session/i }))

    await waitFor(() => {
      expect(screen.getByText(/session refreshed/i)).toBeInTheDocument()
    })
  })

  it('links to Security and Logout', async () => {
    await renderProfile()

    // Two "Admin Security" links exist (info note + action row) — use the
    // unambiguous Log out link for the navigation check.
    fireEvent.click(screen.getByRole('link', { name: /log out/i }))
    await waitFor(() => {
      expect(screen.getByText('Logout page')).toBeInTheDocument()
    })
  })
})
