import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { InfoNote } from '../../components/ui/States'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

/** Logout (protected /logout): confirm, then F4. revokeAllDevices defaults
 *  to true — the admin keeps the default unless they deliberately uncheck
 *  it. The server call runs first; local state is cleared either way. */
export function LogoutPage() {
  const { status, session, logout } = useAuth()
  const { pushToast } = useToast()
  const navigate = useNavigate()
  const [revokeAll, setRevokeAll] = useState(true)
  const [busy, setBusy] = useState(false)

  if (status === 'anonymous') return <Navigate to="/login" replace />

  async function handleLogout() {
    setBusy(true)
    try {
      await logout(revokeAll)
      pushToast(
        'success',
        revokeAll
          ? 'Signed out — all sessions for this admin were revoked.'
          : 'Signed out of this browser.',
      )
      navigate('/login', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Log out</h1>
          <p>End the current admin session.</p>
        </div>
      </div>

      <Card title="Confirm log out" subtitle={`Signed in as ${session?.username ?? session?.adminKey ?? 'admin'}.`}>
        <p style={{ fontSize: 13.5, color: 'var(--text-dim)' }}>
          Logging out calls the backend (F4), which revokes the session immediately. With
          “revoke all devices” on — the default — every session for this admin is revoked, not
          just this browser. You will need your password and authenticator code to sign in again.
        </p>

        <div style={{ marginTop: 16 }}>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={revokeAll}
              onChange={(e) => setRevokeAll(e.target.checked)}
              disabled={busy}
            />
            <span>
              Revoke all sessions on all devices (recommended)
              <small>
                Every other browser or device signed in as this admin is signed out too. Uncheck
                to end only this browser’s session.
              </small>
            </span>
          </label>
        </div>

        <div style={{ marginTop: 16 }}>
          <InfoNote>
            The session token lives in this tab only. Closing the tab also ends the session, but
            only a real log out revokes it server-side.
          </InfoNote>
        </div>

        <div className="form-actions" style={{ justifyContent: 'flex-start', marginTop: 18 }}>
          <Button
            variant="danger"
            onClick={handleLogout}
            loading={busy}
            icon={<LogOut size={16} aria-hidden="true" />}
          >
            Log out
          </Button>
          <Button variant="ghost" onClick={() => navigate('/overview')} disabled={busy}>
            Stay signed in
          </Button>
        </div>
      </Card>
    </div>
  )
}
