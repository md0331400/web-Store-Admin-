import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { SecurityPage } from './SecurityPage'
import { renderPage, resetMock, seedSession } from '../auth/test-utils'

describe('SecurityPage — enrolled admin (F5/F6/F7/G12)', () => {
  beforeEach(() => {
    resetMock()
  })

  async function renderSecurity() {
    await seedSession()
    renderPage(<SecurityPage />, '/security', {
      extraRoutes: [{ path: '/profile', element: <div>Profile page</div> }],
    })
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /admin security/i })).toBeInTheDocument()
    })
    await waitFor(() => {
      // Card title is an h2; the page subtitle carries the same words.
      expect(screen.getByRole('heading', { name: 'Two-factor authentication' })).toBeInTheDocument()
    })
  }

  it('shows the enrolled TOTP state and the session capabilities', async () => {
    await renderSecurity()

    await waitFor(() => {
      expect(screen.getByText('Active')).toBeInTheDocument()
    })
    expect(screen.getByText('apps:*')).toBeInTheDocument()
    expect(screen.getByText('audit:read')).toBeInTheDocument()
    // Enrolled admins get regeneration, not a fresh enrollment.
    expect(screen.getByText(/regenerate recovery codes/i)).toBeInTheDocument()
    expect(screen.queryByText(/set up two-factor authentication/i)).not.toBeInTheDocument()
    // Shell-only tasks are help text, never buttons.
    expect(screen.getByText(/admin-totp-reset\.mjs/)).toBeInTheDocument()
    expect(screen.getByText(/admin-totp-bootstrap\.mjs/)).toBeInTheDocument()
  })

  it('regenerates recovery codes with a fresh TOTP code and shows them once', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/fresh authenticator code/i), {
      target: { value: '123456' },
    })
    fireEvent.click(screen.getByRole('button', { name: /regenerate codes/i }))

    await waitFor(() => {
      expect(screen.getByText(/regenerate recovery codes\?/i)).toBeInTheDocument()
    })
    fireEvent.click(screen.getByRole('button', { name: /^regenerate$/i }))

    await waitFor(() => {
      expect(screen.getByText('MOCK-RC01-AAAA')).toBeInTheDocument()
    })
    expect(screen.getByText(/shown once/i)).toBeInTheDocument()

    // Acknowledgement is required before the dialog can close.
    const close = screen.getByRole('button', { name: /i saved them/i })
    expect(close).toBeDisabled()
    fireEvent.click(screen.getByLabelText(/i saved these codes somewhere safe/i))
    expect(close).toBeEnabled()
    fireEvent.click(close)

    await waitFor(() => {
      expect(screen.queryByText('MOCK-RC01-AAAA')).not.toBeInTheDocument()
    })
  })

  it('refuses regeneration with a bad code', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/fresh authenticator code/i), {
      target: { value: '000000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /regenerate codes/i }))
    fireEvent.click(screen.getByRole('button', { name: /^regenerate$/i }))

    await waitFor(() => {
      // Same message in the inline error box and in the toast.
      expect(screen.getAllByText(/code is wrong or expired/i).length).toBeGreaterThan(0)
    })
    expect(screen.queryByText('MOCK-RC01-AAAA')).not.toBeInTheDocument()
  })

  it('changes the username (G12)', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/^username \*/i), { target: { value: 'newadmin' } })
    fireEvent.click(screen.getByRole('button', { name: /change username/i }))

    await waitFor(() => {
      expect(screen.getByText(/username changed to newadmin/i)).toBeInTheDocument()
    })
  })

  it('rejects an invalid username client-side', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/^username \*/i), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: /change username/i }))

    expect(screen.getByText(/username must be 3–60 characters/i)).toBeInTheDocument()
  })

  it('changes the password with step-up and reports the consequences', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/current password/i), {
      target: { value: 'admin123' },
    })
    fireEvent.change(screen.getByLabelText(/^new password \*/i), {
      target: { value: 'newpass123' },
    })
    fireEvent.change(screen.getByLabelText(/repeat new password/i), {
      target: { value: 'newpass123' },
    })
    fireEvent.change(screen.getByLabelText(/authenticator code \(step-up\)/i), {
      target: { value: '123456' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))

    await waitFor(() => {
      // The inline result text (the toast carries a shorter variant).
      expect(screen.getByText(/all other sessions were revoked/i)).toBeInTheDocument()
    })
  })

  it('rejects a password change with a wrong current password', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/current password/i), {
      target: { value: 'wrongpass' },
    })
    fireEvent.change(screen.getByLabelText(/^new password \*/i), {
      target: { value: 'newpass123' },
    })
    fireEvent.change(screen.getByLabelText(/repeat new password/i), {
      target: { value: 'newpass123' },
    })
    fireEvent.change(screen.getByLabelText(/authenticator code \(step-up\)/i), {
      target: { value: '123456' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))

    await waitFor(() => {
      // The error map rewords the backend's 401 into the generic
      // invalid-credentials text, shown in the inline box and the toast.
      expect(screen.getAllByText(/invalid credentials/i).length).toBeGreaterThan(0)
    })
  })

  it('rejects mismatched new passwords client-side', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/current password/i), {
      target: { value: 'admin123' },
    })
    fireEvent.change(screen.getByLabelText(/^new password \*/i), {
      target: { value: 'newpass123' },
    })
    fireEvent.change(screen.getByLabelText(/repeat new password/i), {
      target: { value: 'different' },
    })
    fireEvent.change(screen.getByLabelText(/authenticator code \(step-up\)/i), {
      target: { value: '123456' },
    })
    fireEvent.click(screen.getByRole('button', { name: /change password/i }))

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()
  })

  it('labels email change as not supported and never offers the field', async () => {
    await renderSecurity()

    expect(screen.getByText(/email change is not supported/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/new email/i)).not.toBeInTheDocument()
  })
})
