// Report detail (G5b status patch, G5c delete).
// There is NO single-report GET on the backend — the detail view loads
// the G5a list and shows the matching row's data only (plan §4.5).

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import type { ReportAdmin } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Select } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Badge, CapabilityNote, ErrorState, InfoNote, Skeleton } from '../../components/ui/States'

type ReportStatus = 'open' | 'resolved' | 'spam'
type LoadState = 'loading' | 'ready' | 'error'

function statusTone(status: ReportStatus): 'warning' | 'success' | 'danger' {
  if (status === 'open') return 'warning'
  if (status === 'spam') return 'danger'
  return 'success'
}

export function ReportDetailPage() {
  const { key } = useParams<{ key: string }>()
  const navigate = useNavigate()
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()

  const canWrite = hasCapability('reports:write')
  const canDelete = hasCapability('reports:delete')

  const [report, setReport] = useState<ReportAdmin | null>(null)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [retryTick, setRetryTick] = useState(0)

  const [newStatus, setNewStatus] = useState<ReportStatus>('resolved')
  const [statusOpen, setStatusOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    if (!key) {
      setErrorMsg('No report key in the URL.')
      setLoadState('error')
      return
    }
    let cancelled = false
    async function load() {
      setLoadState('loading')
      try {
        // No single-report GET exists — find the row in the G5a list.
        const res = await api.listReports({ limit: 100 })
        const found = res.items.find((r) => r.key === key)
        if (cancelled) return
        if (!found) {
          setErrorMsg('Report not found.')
          setLoadState('error')
          return
        }
        setReport(found)
        setNewStatus(found.status === 'open' ? 'resolved' : found.status)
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

  async function doStatusChange() {
    if (!report || !key) return
    setActionLoading(true)
    try {
      const updated = await api.updateReport(key, newStatus)
      setReport(updated)
      pushToast('success', `Report marked as ${newStatus}.`)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setActionLoading(false)
      setStatusOpen(false)
    }
  }

  async function doDelete() {
    if (!key) return
    setActionLoading(true)
    try {
      await api.deleteReport(key)
      pushToast('success', 'Report deleted.')
      navigate('/reports')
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
            <h1>Report details</h1>
          </div>
        </div>
        <Skeleton lines={8} />
      </>
    )
  }

  if (loadState === 'error' || !report) {
    return (
      <>
        <div className="page__header">
          <div>
            <h1>Report details</h1>
          </div>
          <Link className="btn btn--ghost btn--sm" to="/reports">
            ‹ Reports
          </Link>
        </div>
        <ErrorState
          message={errorMsg || 'Report not found.'}
          requestId={requestId}
          onRetry={() => setRetryTick((t) => t + 1)}
        />
      </>
    )
  }

  return (
    <>
      <div className="page__header">
        <div>
          <h1>{report.subject}</h1>
          <p>
            <Badge tone={statusTone(report.status)}>{report.status}</Badge>{' '}
            <code>{report.type}</code>
          </p>
        </div>
        <Link className="btn btn--ghost btn--sm" to="/reports">
          ‹ Reports
        </Link>
      </div>

      {report.type === 'auto_review' && (
        <InfoNote>
          This is an auto-review report, created automatically when the review was submitted. Deleting
          the review does not delete this report.
        </InfoNote>
      )}

      <Card title="Report">
        <dl className="detail-grid">
          <div>
            <dt>Subject</dt>
            <dd>{report.subject}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>
              <code>{report.type}</code>
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <Badge tone={statusTone(report.status)}>{report.status}</Badge>
            </dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{formatDateTime(report.timestamp)}</dd>
          </div>
          <div>
            <dt>Target app</dt>
            <dd>
              {report.appKey ? (
                <Link to={`/apps/${report.appKey}`}>{report.appName ?? report.appKey}</Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{report.source ?? '—'}</dd>
          </div>
          <div>
            <dt>Reporter</dt>
            <dd>
              {report.userId ? (
                <Link to={`/users/${report.userId}`}>{report.username ?? report.userId}</Link>
              ) : (
                (report.username ?? '—')
              )}
            </dd>
          </div>
          <div>
            <dt>Reporter email</dt>
            <dd>{report.email ?? '—'}</dd>
          </div>
        </dl>
        <div style={{ marginTop: 16 }}>
          <dt className="field__label">Message</dt>
          <p style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{report.message}</p>
        </div>
      </Card>

      <Card title="Triage">
        <div className="form-row">
          <Field label="Change status" htmlFor="report-status">
            <Select
              id="report-status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ReportStatus)}
              disabled={!canWrite}
            >
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="spam">Spam</option>
            </Select>
          </Field>
          <div />
        </div>
        <div className="toolbar">
          <Button
            variant="primary"
            onClick={() => setStatusOpen(true)}
            disabled={!canWrite || newStatus === report.status || actionLoading}
          >
            Update status
          </Button>
          <Button
            variant="danger"
            onClick={() => setDeleteOpen(true)}
            disabled={!canDelete || actionLoading}
            icon={<Trash2 size={16} aria-hidden="true" />}
          >
            Delete report
          </Button>
        </div>
        {!canWrite && (
          <CapabilityNote capability="reports:write">
            Changing the status is disabled for this admin.
          </CapabilityNote>
        )}
        {!canDelete && (
          <CapabilityNote capability="reports:delete">Deleting reports is disabled for this admin.</CapabilityNote>
        )}
      </Card>

      {statusOpen && (
        <ConfirmDialog
          title={`Mark report as ${newStatus}?`}
          message={
            <>
              Change the status of <strong>{report.subject}</strong> from{' '}
              <strong>{report.status}</strong> to <strong>{newStatus}</strong>?
            </>
          }
          confirmLabel={`Mark as ${newStatus}`}
          danger={newStatus === 'spam'}
          loading={actionLoading}
          onConfirm={() => void doStatusChange()}
          onCancel={() => setStatusOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete report?"
          message={
            <>
              Delete the report <strong>{report.subject}</strong>? This cannot be undone.
            </>
          }
          confirmLabel="Delete report"
          loading={actionLoading}
          onConfirm={() => void doDelete()}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </>
  )
}
