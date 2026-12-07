import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, ShieldOff, Terminal } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Badge, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { formatDateTime } from '../../lib/format'
import { useAuth } from '../../state/auth'
import { CredentialsCard } from './CredentialsCard'
import { EnrollmentCard } from './EnrollmentCard'
import { RecoveryCodesModal } from './RecoveryCodesModal'
import { RegenerateRecoveryCard } from './RegenerateRecoveryCard'

/** Admin Security (protected /security): TOTP status + enrollment (F5/F6),
 *  recovery regeneration (F7), credential changes (G12), session
 *  capabilities (F3). F8 reset + first-enrollment bootstrap are shell-only
 *  by design — surfaced as help text, never as buttons. */
export function SecurityPage() {
  const { session, refreshSession } = useAuth()
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [recoveryTitle, setRecoveryTitle] = useState('Recovery codes')

  if (!session) {
    return (
      <div className="page">
        <div className="page__header">
          <div>
            <h1>Admin Security</h1>
            <p>Two-factor authentication, recovery codes and admin credentials.</p>
          </div>
          <MockBadge />
        </div>
        <Skeleton lines={6} />
      </div>
    )
  }

  const totp = session.totp
  const enrolled = totp.enrolled && totp.status === 'active'

  function showRecoveryCodes(codes: string[], title: string) {
    setRecoveryTitle(title)
    setRecoveryCodes(codes)
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Admin Security</h1>
          <p>Two-factor authentication, recovery codes and admin credentials.</p>
        </div>
        <MockBadge />
      </div>

      <div className="grid-2">
        <Card
          title="Two-factor authentication"
          subtitle="Status from the current session (F3)."
          actions={
            enrolled ? (
              <Badge tone="success">
                <ShieldCheck size={12} aria-hidden="true" /> Active
              </Badge>
            ) : (
              <Badge tone="warning">
                <ShieldOff size={12} aria-hidden="true" /> {totp.status === 'pending' ? 'Pending' : 'Not enrolled'}
              </Badge>
            )
          }
        >
          <dl className="detail-grid">
            <div>
              <dt>Enrolled</dt>
              <dd>{totp.enrolled ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{totp.status}</dd>
            </div>
            <div>
              <dt>Last verified</dt>
              <dd>
                {totp.lastVerifiedAt ? formatDateTime(totp.lastVerifiedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt>Admin key</dt>
              <dd>{session.adminKey}</dd>
            </div>
          </dl>
          <div style={{ marginTop: 12 }}>
            <InfoNote>
              “Last verified” always shows — here: the backend always reports{' '}
              <code>null</code> for it (audit L-1). It is not a panel bug.
            </InfoNote>
          </div>
          {enrolled && (
            <p style={{ fontSize: 13, color: 'var(--text-dim)', marginTop: 12 }}>
              The active secret cannot be re-rolled over HTTP. Rotating it needs the shell-only
              TOTP reset (F8) followed by the bootstrap script — see “Shell-only tasks” below.
            </p>
          )}
        </Card>

        <Card title="Session capabilities" subtitle="From F3 — re-checked by the backend on every request.">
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
          <p style={{ fontSize: 13, color: 'var(--text-dim)', marginTop: 12 }}>
            Capabilities gate actions across the panel. Missing ones are granted in the Firebase
            Console (<code>admins/&lt;key&gt;.capabilities</code>) — there is no admin/role
            management screen, by design.
          </p>
          <p style={{ fontSize: 13, marginTop: 8 }}>
            <Link to="/profile">View full session details →</Link>
          </p>
        </Card>
      </div>

      {enrolled ? (
        <RegenerateRecoveryCard
          onRecoveryCodes={(codes) => showRecoveryCodes(codes, 'New recovery codes')}
        />
      ) : (
        <EnrollmentCard
          onRecoveryCodes={(codes) => showRecoveryCodes(codes, 'Recovery codes — save these now')}
          onEnrolled={() => void refreshSession()}
        />
      )}

      <CredentialsCard />

      <Card
        title="Shell-only tasks"
        subtitle="Deliberately never HTTP — exposing them in a browser would be a two-factor bypass."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5 }}>
          <div>
            <p style={{ color: 'var(--text-dim)' }}>
              <Terminal size={14} aria-hidden="true" /> First enrollment (bootstrap) — creates the
              pending TOTP record the login flow activates:
            </p>
            <pre className="code-block" style={{ marginTop: 6 }}>
              node tools/admin-totp-bootstrap.mjs
            </pre>
          </div>
          <div>
            <p style={{ color: 'var(--text-dim)' }}>
              Reset a lost/broken TOTP enrollment (F8) — then run the bootstrap again:
            </p>
            <pre className="code-block" style={{ marginTop: 6 }}>
              node tools/admin-totp-reset.mjs
            </pre>
          </div>
          <p style={{ color: 'var(--text-dim)' }}>
            Both scripts run on a machine holding the Admin SDK credential, in an interactive
            terminal only. They refuse CI/piped runs.
          </p>
        </div>
      </Card>

      {recoveryCodes && (
        <RecoveryCodesModal
          title={recoveryTitle}
          codes={recoveryCodes}
          onAcknowledged={() => setRecoveryCodes(null)}
        />
      )}
    </div>
  )
}
