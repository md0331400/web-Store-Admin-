import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { formatCountdown, formatDateTime } from '../../lib/format'
import { config } from '../../config'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

/** Admin profile (protected /profile): read-only F3 session identity +
 *  session status and a manual refresh. The backend has no profile-edit
 *  endpoint, so nothing here is editable. */
export function ProfilePage() {
  const { session, refreshSession } = useAuth()
  const { pushToast } = useToast()
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Live session countdown (1 h hard expiry — no refresh token exists).
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  if (!session) {
    return (
      <div className="page">
        <div className="page__header">
          <div>
            <h1>Profile</h1>
            <p>Your admin identity and current session.</p>
          </div>
          <MockBadge />
        </div>
        <Skeleton lines={6} />
      </div>
    )
  }

  const remainingSeconds = Math.max(0, Math.floor((session.sessionExpiresAt - now) / 1000))
  const expiringSoon = remainingSeconds > 0 && remainingSeconds <= config.sessionWarnSeconds

  async function handleRefresh() {
    setRefreshing(true)
    try {
      await refreshSession()
      pushToast('success', 'Session refreshed.')
    } catch {
      pushToast('error', 'Could not refresh the session. Try again.')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Profile</h1>
          <p>Your admin identity and current session.</p>
        </div>
        <MockBadge />
      </div>

      <div className="grid-2">
        <Card title="Admin identity" subtitle="From the session check (F3). Read-only — the backend has no profile-edit endpoint.">
          <dl className="detail-grid">
            <div>
              <dt>Admin key</dt>
              <dd>{session.adminKey}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{session.username}</dd>
            </div>
            <div>
              <dt>Email (masked)</dt>
              <dd>{session.email}</dd>
            </div>
            <div>
              <dt>Admin UID</dt>
              <dd>{session.uid ?? '—'}</dd>
            </div>
          </dl>
          <div style={{ marginTop: 12 }}>
            <InfoNote>
              Name, email, phone and other profile fields cannot be edited here — there is no
              backend operation for it. Username and password change live under{' '}
              <Link to="/security">Admin Security</Link>.
            </InfoNote>
          </div>
        </Card>

        <Card
          title="Two-factor authentication"
          subtitle="TOTP status for this admin."
          actions={
            session.totp.enrolled && session.totp.status === 'active' ? (
              <Badge tone="success">
                <ShieldCheck size={12} aria-hidden="true" /> Active
              </Badge>
            ) : (
              <Badge tone="warning">{session.totp.status}</Badge>
            )
          }
        >
          <dl className="detail-grid">
            <div>
              <dt>Enrolled</dt>
              <dd>{session.totp.enrolled ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{session.totp.status}</dd>
            </div>
            <div>
              <dt>Last verified</dt>
              <dd>—</dd>
            </div>
          </dl>
          <p style={{ fontSize: 13, color: 'var(--text-dim)', marginTop: 12 }}>
            {session.totp.enrolled
              ? 'Manage enrollment and recovery codes under Admin Security.'
              : 'Two-factor authentication is not active for this admin. Set it up under Admin Security.'}
          </p>
          <div style={{ marginTop: 12 }}>
            <Link className="btn btn--outline btn--sm" to="/security">
              Manage two-factor authentication
            </Link>
          </div>
        </Card>
      </div>

      <Card
        title="Current session"
        subtitle="Issued by F2 after password + TOTP. Sessions last 1 hour and cannot be refreshed — expiry means signing in again (F1 → F2)."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            loading={refreshing}
            icon={<RefreshCw size={14} aria-hidden="true" />}
          >
            Refresh session
          </Button>
        }
      >
        <dl className="detail-grid">
          <div>
            <dt>Token type</dt>
            <dd>{session.tokenType}</dd>
          </div>
          <div>
            <dt>Issued at</dt>
            <dd>{formatDateTime(session.issuedAt)}</dd>
          </div>
          <div>
            <dt>Expires at</dt>
            <dd>{formatDateTime(session.sessionExpiresAt)}</dd>
          </div>
          <div>
            <dt>Time remaining</dt>
            <dd>
              {remainingSeconds <= 0 ? (
                <Badge tone="danger">Expired — sign in again</Badge>
              ) : (
                <>
                  {formatCountdown(remainingSeconds)}{' '}
                  {expiringSoon && <Badge tone="warning">Expiring soon</Badge>}
                </>
              )}
            </dd>
          </div>
        </dl>
        <div style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 13, marginBottom: 8 }}>Capabilities</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {session.capabilities.length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>No capabilities.</span>
            ) : (
              session.capabilities.map((cap) => (
                <Badge key={cap} tone="accent">
                  {cap}
                </Badge>
              ))
            )}
          </div>
        </div>
        <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn--outline btn--sm" to="/security">
            Admin Security
          </Link>
          <Link className="btn btn--ghost btn--sm" to="/logout">
            <LogOut size={14} aria-hidden="true" /> Log out
          </Link>
        </div>
      </Card>
    </div>
  )
}
