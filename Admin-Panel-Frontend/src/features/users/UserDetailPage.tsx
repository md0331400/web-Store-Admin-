// User detail (G3b) — unmasked, audit-logged by the backend.
// Actions: block/unblock (G3c), delete with deleteAuthUser choice (G3d),
// password reset (G3e — the backend sends a reset email/link; it never
// generates or returns a temporary password).
// No profile-field editing: the backend has no such endpoint (G3c is
// `blocked`-only), so profile fields are labelled read-only.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Ban, KeyRound, MessageSquare, Trash2 } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatDateTime } from '../../lib/format'
import type { UserAdminDetail } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import {
  Badge,
  CapabilityNote,
  EmptyState,
  ErrorState,
  InfoNote,
  Skeleton,
} from '../../components/ui/States'

type LoadState = 'loading' | 'ready' | 'error'

function Stars({ rating }: { rating: number }) {
  const filled = '★'.repeat(Math.max(0, Math.min(5, rating)))
  const empty = '☆'.repeat(5 - Math.max(0, Math.min(5, rating)))
  return (
    <span aria-label={`${rating} out of 5 stars`}>
      {filled}
      {empty}
    </span>
  )
}

export function UserDetailPage() {
  const { key } = useParams<{ key: string }>()
  const navigate = useNavigate()
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()

  const canWrite = hasCapability('users:write')
  const canDelete = hasCapability('users:delete')

  const [user, setUser] = useState<UserAdminDetail | null>(null)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [retryTick, setRetryTick] = useState(0)

  const [blockOpen, setBlockOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteAuthUser, setDeleteAuthUser] = useState(false)
  const [typedName, setTypedName] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [resetNote, setResetNote] = useState<string | null>(null)

  useEffect(() => {
    if (!key) {
      setErrorMsg('No user key in the URL.')
      setLoadState('error')
      return
    }
    let cancelled = false
    async function load() {
      setLoadState('loading')
      try {
        const detail = await api.getUser(key as string)
        if (cancelled) return
        setUser(detail)
        setLoadState('ready')
      } catch (err) {
        if (cancelled) return
        setErrorMsg(userMessage(err))
        setRequestId(err instanceof ApiError ? err.requestId : undefined)
        setLoadState('error')
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [key, retryTick])

  async function toggleBlock() {
    if (!user || !key) return
    setActionLoading(true)
    try {
      const updated = await api.updateUser(key, { blocked: !user.blocked })
      setUser({ ...user, blocked: updated.blocked, status: updated.status })
      pushToast('success', updated.blocked ? 'User blocked.' : 'User unblocked.')
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setActionLoading(false)
      setBlockOpen(false)
    }
  }

  async function doResetPassword() {
    if (!user || !key) return
    setActionLoading(true)
    try {
      const result = await api.resetUserPassword(key)
      const note = result.emailSent
        ? `Password reset email sent to ${user.email}.`
        : result.linkGenerated
          ? 'Password reset link generated — share it with the user.'
          : 'Password reset accepted.'
      setResetNote(`${note} The backend sends a reset email/link — it does not generate a temporary password.`)
      pushToast('success', note)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setActionLoading(false)
      setResetOpen(false)
    }
  }

  async function doDelete() {
    if (!user || !key) return
    setActionLoading(true)
    try {
      const result = await api.deleteUser(key, deleteAuthUser)
      pushToast(
        'success',
        result.authDeleted
          ? 'User deleted — the Firebase Auth user was also deleted.'
          : 'User deleted — the Firebase Auth user was kept.',
      )
      navigate('/users')
    } catch (err) {
      pushToast('error', userMessage(err))
      setActionLoading(false)
      setDeleteOpen(false)
    }
  }

  if (loadState === 'loading') {
    return (
      <>
        <div className="page__header">
          <div>
            <h1>User details</h1>
          </div>
        </div>
        <Skeleton lines={8} />
      </>
    )
  }

  if (loadState === 'error' || !user) {
    return (
      <>
        <div className="page__header">
          <div>
            <h1>User details</h1>
          </div>
          <Link className="btn btn--ghost btn--sm" to="/users">
            ‹ Users
          </Link>
        </div>
        <ErrorState
          message={errorMsg || 'User not found.'}
          requestId={requestId}
          onRetry={() => setRetryTick((t) => t + 1)}
        />
      </>
    )
  }

  const reviews = user.reviews ?? []
  const reports = user.reports ?? []
  const deleteConfirmed = typedName.trim() === user.name

  return (
    <>
      <div className="page__header">
        <div>
          <h1>{user.name}</h1>
          <p>
            {user.blocked ? <Badge tone="danger">Blocked</Badge> : <Badge tone="success">Active</Badge>}{' '}
            <span>{user.status}</span>
          </p>
        </div>
        <Link className="btn btn--ghost btn--sm" to="/users">
          ‹ Users
        </Link>
      </div>

      <InfoNote>
        This view shows unmasked contact details (G3b). Every unmasked view is audit-logged by the backend.
      </InfoNote>
      {resetNote && <InfoNote>{resetNote}</InfoNote>}

      <Card title="Profile">
        <dl className="detail-grid">
          <div>
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{user.number ?? '—'}</dd>
          </div>
          <div>
            <dt>Gender</dt>
            <dd>{user.gender ?? '—'}</dd>
          </div>
          <div>
            <dt>UID</dt>
            <dd>{user.uid ?? '—'}</dd>
          </div>
          <div>
            <dt>Auth provider</dt>
            <dd>{user.authProvider ?? '—'}</dd>
          </div>
          <div>
            <dt>Signup source</dt>
            <dd>{user.signupSource ?? '—'}</dd>
          </div>
          <div>
            <dt>Signup campaign</dt>
            <dd>{user.signupCampaign ?? '—'}</dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd>{formatDateTime(user.createdAt)}</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>{user.updatedAt ? formatDateTime(user.updatedAt) : '—'}</dd>
          </div>
          <div>
            <dt>Reviews</dt>
            <dd>{user.reviewCount ?? reviews.length}</dd>
          </div>
          <div>
            <dt>Reports</dt>
            <dd>{user.reportCount ?? reports.length}</dd>
          </div>
        </dl>
        <p className="field__hint" style={{ marginTop: 12 }}>
          Profile fields are read-only — the backend has no profile-edit endpoint (G3c changes blocked
          status only).
        </p>
      </Card>

      <Card title="Account actions">
        <div className="toolbar">
          <Button
            variant={user.blocked ? 'secondary' : 'outline'}
            onClick={() => setBlockOpen(true)}
            disabled={!canWrite || actionLoading}
            icon={<Ban size={16} aria-hidden="true" />}
          >
            {user.blocked ? 'Unblock user' : 'Block user'}
          </Button>
          <Button
            variant="outline"
            onClick={() => setResetOpen(true)}
            disabled={!canWrite || actionLoading}
            icon={<KeyRound size={16} aria-hidden="true" />}
          >
            Send password reset
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDeleteAuthUser(false)
              setTypedName('')
              setDeleteOpen(true)
            }}
            disabled={!canDelete || actionLoading}
            icon={<Trash2 size={16} aria-hidden="true" />}
          >
            Delete user
          </Button>
        </div>
        {!canWrite && (
          <CapabilityNote capability="users:write">
            Block and password reset are disabled for this admin.
          </CapabilityNote>
        )}
        {!canDelete && (
          <CapabilityNote capability="users:delete">Delete is disabled for this admin.</CapabilityNote>
        )}
      </Card>

      <Card title={`Reviews by ${user.name}`} subtitle={`${reviews.length} review(s)`}>
        {reviews.length === 0 ? (
          <EmptyState title="No reviews yet" description="This user has not reviewed any app." />
        ) : (
          reviews.map((r) => (
            <div key={r.reviewId} className="list-row">
              <div>
                <div>
                  <Link to={`/apps/${r.appKey}`}>{r.appName ?? r.appKey}</Link> · <Stars rating={r.rating} />
                </div>
                <div>{r.comment}</div>
                <small>{formatDate(r.date)}</small>
              </div>
            </div>
          ))
        )}
      </Card>

      <Card title={`Reports involving ${user.name}`} subtitle={`${reports.length} report(s)`}>
        {reports.length === 0 ? (
          <EmptyState
            title="No reports"
            description="No reports name this user as reporter or subject."
            icon={<MessageSquare size={28} aria-hidden="true" />}
          />
        ) : (
          reports.map((r) => (
            <div key={r.key} className="list-row">
              <div>
                <Link to={`/reports/${r.key}`}>{r.subject}</Link>
                <div>
                  <Badge tone={r.status === 'open' ? 'warning' : r.status === 'spam' ? 'danger' : 'success'}>
                    {r.status}
                  </Badge>{' '}
                  <small>{formatDate(r.timestamp)}</small>
                </div>
              </div>
            </div>
          ))
        )}
      </Card>

      {blockOpen && (
        <ConfirmDialog
          title={user.blocked ? 'Unblock user?' : 'Block user?'}
          message={
            user.blocked
              ? `Unblock ${user.name}? They will be able to sign in again.`
              : `Block ${user.name}? They will not be able to sign in while blocked.`
          }
          confirmLabel={user.blocked ? 'Unblock' : 'Block'}
          danger={!user.blocked}
          loading={actionLoading}
          onConfirm={() => void toggleBlock()}
          onCancel={() => setBlockOpen(false)}
        />
      )}

      {resetOpen && (
        <ConfirmDialog
          title="Send password reset?"
          message={
            <>
              Send a password-reset email to <strong>{user.email}</strong>? The backend sends a reset
              email/link — it does not generate a temporary password.
            </>
          }
          confirmLabel="Send reset email"
          danger={false}
          loading={actionLoading}
          onConfirm={() => void doResetPassword()}
          onCancel={() => setResetOpen(false)}
        />
      )}

      {deleteOpen && (
        <Modal title={`Delete ${user.name}?`} onClose={() => setDeleteOpen(false)}>
          <div className="confirm-dialog">
            <div className="confirm-dialog__message">
              <p>
                This permanently deletes the user record. There is no undo. Make sure a current export exists
                before deleting.
              </p>
              <p>
                The user&apos;s reviews and reports are <strong>not</strong> deleted with them (defect
                M-11) — they remain, attributed to a deleted user.
              </p>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={deleteAuthUser}
                onChange={(e) => setDeleteAuthUser(e.target.checked)}
              />
              <span>
                Also delete the Firebase Auth user
                <small>
                  Off: only the database record is deleted — the Auth account stays and can sign in again
                  if re-linked. On: the Auth account is deleted too and the user cannot sign in at all.
                </small>
              </span>
            </label>
            <div className="field">
              <label className="field__label" htmlFor="confirm-typed">
                Type &ldquo;{user.name}&rdquo; to confirm
              </label>
              <input
                id="confirm-typed"
                className="input"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder={user.name}
                autoComplete="off"
              />
            </div>
            <div className="modal__footer">
              <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={actionLoading}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => void doDelete()}
                disabled={!deleteConfirmed}
                loading={actionLoading}
              >
                Delete user
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
