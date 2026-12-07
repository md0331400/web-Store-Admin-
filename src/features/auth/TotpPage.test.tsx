import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { TotpPage } from './TotpPage'
import { LoginPage } from './LoginPage'
import { renderPage, resetMock, seedChallenge } from './test-utils'

const overviewStub = <div>Overview page</div>
const securityStub = <div>Security page</div>

describe('TotpPage (F2)', () => {
  beforeEach(() => {
    resetMock()
  })

  async function renderTotp() {
    await seedChallenge()
    renderPage(<TotpPage />, '/login/totp', {
      extraRoutes: [
        { path: '/login', element: <LoginPage /> },
        { path: '/overview', element: overviewStub },
        { path: '/security', element: securityStub },
      ],
    })
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /two-factor verification/i })).toBeInTheDocument()
    })
  }

  it('verifies a TOTP code and navigates to the overview', async () => {
    await renderTotp()

    fireEvent.change(screen.getByLabelText(/authenticator code/i), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Overview page')).toBeInTheDocument()
    })
  })

  it('rejects a wrong code with a field error and keeps the challenge alive', async () => {
    await renderTotp()

    fireEvent.change(screen.getByLabelText(/authenticator code/i), { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    await waitFor(() => {
      expect(screen.getByText(/code is wrong or expired/i)).toBeInTheDocument()
    })
    // Still on the TOTP page — the challenge survives a wrong code.
    expect(screen.getByRole('heading', { name: /two-factor verification/i })).toBeInTheDocument()
  })

  it('burns the challenge after 5 wrong codes and offers sign-in again', async () => {
    await renderTotp()

    for (let i = 0; i < 4; i++) {
      fireEvent.change(screen.getByLabelText(/authenticator code/i), {
        target: { value: '000000' },
      })
      fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))
      await waitFor(() => {
        expect(screen.getByText(/code is wrong or expired/i)).toBeInTheDocument()
      })
    }

    // 5th wrong code burns the challenge — the form is replaced by the
    // expired state (the error map rewords the backend message).
    fireEvent.change(screen.getByLabelText(/authenticator code/i), {
      target: { value: '000000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    await waitFor(() => {
      expect(screen.getByText(/already used/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Back to sign in' })).toBeInTheDocument()
  })

  it('validates the code format client-side before calling the API', async () => {
    await renderTotp()

    fireEvent.change(screen.getByLabelText(/authenticator code/i), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    expect(screen.getByText(/code must be exactly 6 digits/i)).toBeInTheDocument()
  })

  it('signs in with a recovery code and routes to re-enrollment', async () => {
    await renderTotp()

    fireEvent.click(screen.getByRole('button', { name: /use a recovery code/i }))
    fireEvent.change(screen.getByLabelText(/recovery code/i), {
      target: { value: 'MOCK-RC01-AAAA' },
    })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Security page')).toBeInTheDocument()
    })
    expect(screen.getByText(/re-enroll two-factor/i)).toBeInTheDocument()
  })

  it('rejects an unknown recovery code', async () => {
    await renderTotp()

    fireEvent.click(screen.getByRole('button', { name: /use a recovery code/i }))
    fireEvent.change(screen.getByLabelText(/recovery code/i), {
      target: { value: 'NOT-A-CODE' },
    })
    fireEvent.click(screen.getByRole('button', { name: /verify and sign in/i }))

    await waitFor(() => {
      expect(screen.getByText(/recovery code is wrong or already used/i)).toBeInTheDocument()
    })
  })

  it('redirects to /login when visited with no pending challenge', async () => {
    renderPage(<TotpPage />, '/login/totp', {
      extraRoutes: [{ path: '/login', element: <LoginPage /> }],
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^sign in$/i })).toBeInTheDocument()
    })
  })
})
