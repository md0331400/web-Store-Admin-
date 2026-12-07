import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { api } from '../../api'
import { GATED_CAPABILITIES } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Badge, CapabilityNote, EmptyState, ErrorState, InfoNote, Skeleton } from '../../components/ui/States'
import { Table } from '../../components/ui/Table'
import type { VisitorDetail } from '../../api/types'

/** Visitor detail (G8b) with gated deletes (G8c history, G8d visitor).
 *  Both deletes need `analytics:write`, which is not in the default
 *  capability set — the buttons render disabled with a CapabilityNote when
 *  the capability is missing. Unmasked fields are only ever shown when the
 *  backend returned them (capability `analytics:read-unmasked`). */
export function VisitorDetailPage() {
  const { key } = useParams<{ key: string }>()
  const navigate = useNavigate()
  const { pushToast } = useToast()
  const { hasCapability } = useAuth()
  const canDelete = hasCapability(GATED_CAPABILITIES.analyticsWrite)

  const [visitor, setVisitor] = useState<VisitorDetail | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [confirmHistory, setConfirmHistory] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!key) return
    setStatus('loading')
    setError('')
    try {
      const detail = await api.getVisitor(key)
      setVisitor(detail)
      setStatus('ready')
    } catch (err) {
      setError(userMessage(err))
      setRequestId(err instanceof ApiError ? err.requestId : undefined)
      setStatus('error')
    }
  }, [key])

  useEffect(() => {
    void load()
  }, [load])

  async function handleDeleteHistory() {
    if (!key) return
    setBusy(true)
    try {
      await api.deleteVisitorHistory(key)
      pushToast('success', 'Visit history deleted.')
      setConfirmHistory(false)
      await load()
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteVisitor() {
    if (!key) return
    setBusy(true)
    try {
      await api.deleteVisitor(key)
      pushToast('success', 'Visitor deleted.')
      navigate('/visitors')
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Visitor details</h1>
          <p>Masked fields are shown by default (G8b). PII is never shown unmasked without the capability.</p>
        </div>
        <Link className="btn btn--ghost btn--sm" to="/visitors">
          <ArrowLeft size={14} aria-hidden="true" /> Back to visitors
        </Link>
      </div>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState message={error} requestId={requestId} onRetry={() => void load()} />}

      {status === 'ready' && visitor && (
        <>
          <Card
            title={visitor.unmasked ? 'Visitor (unmasked)' : 'Visitor (masked)'}
            subtitle={visitor.key}
            actions={
              visitor.unmasked ? (
                <Badge tone="warning">Unmasked — this read is audit-logged</Badge>
              ) : (
                <Badge tone="muted">Masked</Badge>
              )
            }
          >
            <dl className="detail-grid">
              <div>
                <dt>Name {visitor.unmasked ? '' : '(masked)'}</dt>
                <dd>{visitor.name ?? '—'}</dd>
              </div>
              <div>
                <dt>Email {visitor.unmasked ? '' : '(masked)'}</dt>
                <dd>{visitor.email ?? '—'}</dd>
              </div>
              <div>
                <dt>Phone {visitor.unmasked ? '' : '(masked)'}</dt>
                <dd>{visitor.phone ?? '—'}</dd>
              </div>
              <div>
                <dt>Gender</dt>
                <dd>{visitor.gender ?? '—'}</dd>
              </div>
              <div>
                <dt>Device</dt>
                <dd>{visitor.device ?? '—'}</dd>
              </div>
              <div>
                <dt>Browser</dt>
                <dd>{visitor.browser ?? '—'}</dd>
              </div>
              <div>
                <dt>IP {visitor.unmasked ? '' : '(masked)'}</dt>
                <dd>{visitor.ip ?? '—'}</dd>
              </div>
              <div>
                <dt>Last visit</dt>
                <dd>{formatDateTime(visitor.lastVisit)}</dd>
              </div>
              <div>
                <dt>Total visits</dt>
                <dd>{formatNumber(visitor.visits ?? 0)}</dd>
              </div>
              <div>
                <dt>Battery</dt>
                <dd>{visitor.battery ?? '—'}</dd>
              </div>
              <div>
                <dt>Screen</dt>
                <dd>{visitor.screen ?? '—'}</dd>
              </div>
              <div>
                <dt>Device token</dt>
                <dd>{visitor.deviceToken ?? '—'}</dd>
              </div>
            </dl>
          </Card>

          {!canDelete && (
            <CapabilityNote capability={GATED_CAPABILITIES.analyticsWrite}>
              Deleting this visitor or its visit history is disabled for this admin.
            </CapabilityNote>
          )}

          <Card
            title="Visit history"
            subtitle={`${visitor.visitHistory?.length ?? 0} recorded visits`}
            actions={
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={14} />}
                disabled={!canDelete}
                title={canDelete ? 'Delete visit history' : `Requires ${GATED_CAPABILITIES.analyticsWrite}`}
                onClick={() => setConfirmHistory(true)}
              >
                Delete history
              </Button>
            }
          >
            {!visitor.visitHistory || visitor.visitHistory.length === 0 ? (
              <EmptyState title="No visit history" description="This visitor has no recorded visit history." />
            ) : (
              <Table ariaLabel="Visit history">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Landing page</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {visitor.visitHistory.map((visit, i) => (
                    <tr key={`${visit.date}-${i}`}>
                      <td>{formatDateTime(visit.date)}</td>
                      <td>{visit.landing ?? '—'}</td>
                      <td>{visit.source ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <Card title="Danger zone" subtitle="Permanent actions for this visitor">
            <InfoNote>
              Deleting the visitor removes the record and its history. The backend has no restore
              for a single visitor — export a backup first (G11, in Store Settings).
            </InfoNote>
            <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
              <Button
                variant="danger"
                icon={<Trash2 size={14} />}
                disabled={!canDelete}
                title={canDelete ? 'Delete this visitor' : `Requires ${GATED_CAPABILITIES.analyticsWrite}`}
                onClick={() => setConfirmDelete(true)}
              >
                Delete visitor
              </Button>
            </div>
          </Card>
        </>
      )}

      {confirmHistory && visitor && (
        <ConfirmDialog
          title="Delete visit history"
          message={
            <>
              <span>
                Delete the visit history of <strong>{visitor.name ?? visitor.key}</strong>? The visitor
                record itself stays.
              </span>
              <span>This cannot be undone.</span>
            </>
          }
          confirmLabel="Delete history"
          loading={busy}
          onConfirm={() => void handleDeleteHistory()}
          onCancel={() => setConfirmHistory(false)}
        />
      )}

      {confirmDelete && visitor && (
        <ConfirmDialog
          title="Delete visitor"
          message={
            <>
              <span>
                Permanently delete the visitor <strong>{visitor.name ?? visitor.key}</strong> and all of
                its visit history?
              </span>
              <span>This cannot be undone.</span>
            </>
          }
          confirmLabel="Delete visitor"
          requireText={visitor.name ?? visitor.key}
          requireHint="Type the visitor name to confirm"
          loading={busy}
          onConfirm={() => void handleDeleteVisitor()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}
