import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { mockApi } from '../../mock/adapter'
import { LoginPage } from './LoginPage'
import { TotpPage } from './TotpPage'
import { renderPage, resetMock } from './test-utils'

const overviewStub = <div>Overview page</div>

describe('LoginPage (F1)', () => {
  beforeEach(() => {
    resetMock()
  })

  it('signs in with valid credentials and navigates to the TOTP step', async () => {
    renderPage(<LoginPage />, '/login', {
      extraRoutes: [
        { path: '/login/totp', element: <TotpPage /> },
        { path: '/overview', element: overviewStub },
      ],
    })

    fireEvent.change(screen.getByLabelText(/admin key, email or username/i), {
      target: { value: 'admin1' },
    })
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'admin123' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /two-factor verification/i })).toBeInTheDocument()
    })
  })

  it('accepts email and username identifiers', async () => {
    renderPage(<LoginPage />, '/login', {
      extraRoutes: [{ path: '/login/totp', element: <TotpPage /> }],
    })

    fireEvent.change(screen.getByLabelText(/admin key, email or username/i), {
      target: { value: 'md0331400@gmail.com' },
    })
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'admin123' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /two-factor verification/i })).toBeInTheDocument()
    })
  })

  it('shows a field error for an empty form and never calls the API', async () => {
    renderPage(<LoginPage />, '/login', {
      extraRoutes: [{ path: '/login/totp', element: <TotpPage /> }],
    })

    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(screen.getByText(/identifier is required/i)).toBeInTheDocument()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /two-factor/i })).not.toBeInTheDocument()
  })

  it('shows an opaque 401 error for wrong credentials and lets the admin retry', async () => {
    renderPage(<LoginPage />, '/login', {
      extraRoutes: [{ path: '/login/totp', element: <TotpPage /> }],
    })

    fireEvent.change(screen.getByLabelText(/admin key, email or username/i), {
      target: { value: 'admin1' },
    })
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'wrongpass' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => {
      // The same message renders in the inline error box and in the toast.
      expect(screen.getAllByText(/invalid credentials/i).length).toBeGreaterThan(0)
    })
    // Retry with the right password succeeds.
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'admin123' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /two-factor verification/i })).toBeInTheDocument()
    })
  })

  it('shows the lockout state after 10 failed attempts (429)', async () => {
    // Prime the mock rate limiter: 10 failed logins.
    for (let i = 0; i < 10; i++) {
      await expect(mockApi.login('admin1', 'wrongpass')).rejects.toMatchObject({ status: 401 })
    }

    renderPage(<LoginPage />, '/login', {
      extraRoutes: [{ path: '/login/totp', element: <TotpPage /> }],
    })

    fireEvent.change(screen.getByLabelText(/admin key, email or username/i), {
      target: { value: 'admin1' },
    })
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'wrongpass' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => {
      expect(screen.getByText(/too many failed login attempts/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /locked/i })).toBeDisabled()
  })

  it('shows the bootstrap help when no admin is TOTP-enrolled (403)', async () => {
    mockApi.controls.setTotpEnrolled(false)

    renderPage(<LoginPage />, '/login', {
      extraRoutes: [{ path: '/login/totp', element: <TotpPage /> }],
    })

    fireEvent.change(screen.getByLabelText(/admin key, email or username/i), {
      target: { value: 'admin1' },
    })
    fireEvent.change(screen.getByLabelText(/password \*/i), { target: { value: 'admin123' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => {
      expect(screen.getByText(/no admin is enrolled in two-factor/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/admin-totp-bootstrap\.mjs/)).toBeInTheDocument()
  })

  it('toggles password visibility', () => {
    renderPage(<LoginPage />, '/login')
    const input = screen.getByLabelText(/password \*/i) as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: /show password/i }))
    expect(input.type).toBe('text')
  })
})
