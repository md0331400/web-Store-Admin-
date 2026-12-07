import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { DEFAULT_CAPABILITIES } from '../../config'
import { SecurityPage } from './SecurityPage'
import { renderPage, resetMock, seedSession } from '../auth/test-utils'
import type { SessionInfo } from '../../api/types'

// The mock adapter only ever issues `active` TOTP sessions, so the pending
// enrollment branch is exercised with a stubbed auth context. The API calls
// themselves still go through the real mock adapter (seeded session below).
const pendingSession: SessionInfo = {
  adminKey: 'admin1',
  email: 'm***@gmail.com',
  username: '@sayem0866',
  uid: 'mock-admin-uid-1',
  tokenType: 'admin-session',
  capabilities: [...DEFAULT_CAPABILITIES],
  totp: { enrolled: false, status: 'pending', lastVerifiedAt: null },
  issuedAt: Date.now(),
  sessionExpiresAt: Date.now() + 3600_000,
}

vi.mock('../../state/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../state/auth')>()
  return {
    ...actual,
    useAuth: () => ({
      status: 'authenticated',
      session: pendingSession,
      challengeToken: null,
      challengeExpiresAt: null,
      capabilities: [...DEFAULT_CAPABILITIES],
      hasCapability: (cap: string) => pendingSession.capabilities.includes(cap),
      login: vi.fn(),
      verifyTotp: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn().mockResolvedValue(undefined),
      clearChallenge: vi.fn(),
    }),
  }
})

describe('SecurityPage — pending enrollment (F5 → F6)', () => {
  beforeEach(() => {
    resetMock()
  })

  async function renderSecurity() {
    // The mocked auth context supplies the session; the mock adapter still
    // needs a real stored token for the F5/F6 calls.
    await seedSession()
    renderPage(<SecurityPage />, '/security')
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /admin security/i })).toBeInTheDocument()
    })
  }

  it('shows the pending state and the enrollment flow instead of regeneration', async () => {
    await renderSecurity()

    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText(/set up two-factor authentication/i)).toBeInTheDocument()
    expect(screen.queryByText(/regenerate recovery codes/i)).not.toBeInTheDocument()
  })

  it('enrolls (F5), shows the backend QR + secret, then confirms (F6) and shows recovery codes once', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/step-up code/i), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /get setup code/i }))

    await waitFor(() => {
      expect(screen.getByLabelText(/totp setup qr code/i)).toBeInTheDocument()
    })
    expect(screen.getByText('MOCKJBSWY3DPEHPK3PXP')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/confirm with a fresh code/i), {
      target: { value: '654321' },
    })
    fireEvent.click(screen.getByRole('button', { name: /confirm enrollment/i }))

    await waitFor(() => {
      expect(screen.getByText('MOCK-RC01-AAAA')).toBeInTheDocument()
    })
    expect(screen.getByText(/recovery codes — save these now/i)).toBeInTheDocument()
  })

  it('rejects a bad step-up code for enrollment', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/step-up code/i), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: /get setup code/i }))

    expect(screen.getByText(/code must be exactly 6 digits/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/totp setup qr code/i)).not.toBeInTheDocument()
  })

  it('rejects a bad confirmation code', async () => {
    await renderSecurity()

    fireEvent.change(screen.getByLabelText(/step-up code/i), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /get setup code/i }))
    await waitFor(() => {
      expect(screen.getByLabelText(/totp setup qr code/i)).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText(/confirm with a fresh code/i), {
      target: { value: '000000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /confirm enrollment/i }))

    await waitFor(() => {
      // Same message in the inline error box and in the toast.
      expect(screen.getAllByText(/code is wrong or expired/i).length).toBeGreaterThan(0)
    })
  })
})
