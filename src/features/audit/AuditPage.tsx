import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, RefreshCw } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input, SearchInput } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Badge, EmptyState, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { Table } from '../../components/ui/Table'
import type { AuditEntry } from '../../api/types'

const PAGE_SIZE = 20

/** Activity log (G9a only).
 *  Merged auditLog + adminActivity, newest first. G9b (DELETE /v1/admin/audit)
 *  exists in the API but is DELIBERATELY NOT WIRED: it clears only the legacy
 *  adminActivity node, never the true append-only auditLog (contract §3.7,
 *  audit R-22) — a "clear log" button would be a lie and a forensic hazard.
 *  The log is also incomplete by design (audit M-12): B5/B9 user mutations
 *  are not audited at all, so full coverage is never claimed. */
export function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [detail, setDetail] = useState<AuditEntry | null>(null)

  const load = useCallback(
    async (cursor: string | undefined) => {
      setStatus('loading')
      setError('')
      try {
        const res = await api.listAudit({
          action: actionFilter || undefined,
          actor: actorFilter || undefined,
          from: from || undefined,
          to: to || undefined,
          limit: PAGE_SIZE,
          cursor,
        })
        setEntries(res.items)
        setTotal(res.meta.total ?? res.items.length)
        setNextCursor(res.meta.nextCursor)
        setStatus('ready')
      } catch (err) {
        setError(userMessage(err))
        setRequestId(err instanceof ApiError ? err.requestId : undefined)
        setStatus('error')
      }
    },
    [actionFilter, actorFilter, from, to],
  )

  useEffect(() => {
    void load(cursors[page - 1])
  }, [page, actionFilter, actorFilter, from, to, cursors, load])

  function applyFilters() {
    setPage(1)
    setCursors([undefined])
  }

  function goToPage(n: number) {
    if (n < 1) return
    if (n > page && nextCursor) {
      setCursors((c) => {
        const next = [...c]
        next[n - 1] = nextCursor
        return next
      })
    }
    setPage(n)
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function actorLabel(entry: AuditEntry): string {
    if (entry.actor?.adminKey) return entry.actor.adminKey
    return entry.actor?.type ?? '—'
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Activity Logs</h1>
          <p>Audit log (G9a) — merged auditLog + adminActivity, newest first.</p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load(cursors[page - 1])}>
            Refresh
          </Button>
        </div>
      </div>

      <InfoNote>
        The backend audit log is <strong>append-only and can never be cleared through the API</strong>.
        G9b (DELETE /v1/admin/audit) is deliberately not wired into this panel: it clears only the
        legacy <code>adminActivity</code> node, never the true <code>auditLog</code>. There is no
        clear-all or delete-all control here, by design.
      </InfoNote>
      <InfoNote>
        Coverage is incomplete by design (audit M-12): some user mutations (B5 profile edits, B9
        phone changes) are not audited by the backend at all. Do not treat this log as a complete
        record of every change. For a data export, use the G11 card in{' '}
        <Link to="/settings">Store Settings</Link>.
      </InfoNote>

      <Card>
        <div className="toolbar">
          <SearchInput value={actionFilter} onChange={(v) => { setActionFilter(v); applyFilters() }} placeholder="Filter by action…" label="Filter by action" />
          <SearchInput value={actorFilter} onChange={(v) => { setActorFilter(v); applyFilters() }} placeholder="Filter by actor…" label="Filter by actor" />
          <Field label="From" htmlFor="audit-from">
            <Input id="audit-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); applyFilters() }} />
          </Field>
          <Field label="To" htmlFor="audit-to">
            <Input id="audit-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); applyFilters() }} />
          </Field>
        </div>
      </Card>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState message={error} requestId={requestId} onRetry={() => void load(cursors[page - 1])} />}

      {status === 'ready' && (
        <>
          {entries.length === 0 ? (
            <Card>
              <EmptyState
                title="No audit entries"
                description="No entries match the current filters, or the log is empty for this period."
              />
            </Card>
          ) : (
            <>
              <Table ariaLabel="Audit log">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Action</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Source</th>
                    <th scope="col">Result</th>
                    <th scope="col"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.key}>
                      <td>{formatDateTime(entry.ts)}</td>
                      <td>
                        <div className="table__cell-main">{entry.action}</div>
                        {entry.code && <div className="table__cell-sub">{entry.code}</div>}
                      </td>
                      <td>{actorLabel(entry)}</td>
                      <td>
                        <Badge tone={entry.source === 'auditLog' ? 'accent' : 'default'}>{entry.source}</Badge>
                      </td>
                      <td>
                        {entry.result === 'ok' ? (
                          <Badge tone="success">ok</Badge>
                        ) : entry.result === 'error' ? (
                          <Badge tone="danger">error</Badge>
                        ) : (
                          <Badge tone="muted">{entry.result ?? '—'}</Badge>
                        )}
                      </td>
                      <td>
                        <div className="table__actions">
                          <Button variant="ghost" size="sm" icon={<Eye size={14} />} onClick={() => setDetail(entry)}>
                            Details
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <nav className="pagination" aria-label="Pagination">
                <span className="pagination__info">
                  Page {page} of {totalPages} — {total} entries
                </span>
                <div className="pagination__pages">
                  <button type="button" className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => goToPage(page - 1)} aria-label="Previous page">
                    ‹ Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={page >= totalPages || !nextCursor}
                    onClick={() => goToPage(page + 1)}
                    aria-label="Next page"
                  >
                    Next ›
                  </button>
                </div>
              </nav>
            </>
          )}
        </>
      )}

      {detail && (
        <Modal title={`Audit entry — ${detail.action}`} onClose={() => setDetail(null)} wide>
          <dl className="detail-grid">
            <div>
              <dt>Time</dt>
              <dd>{formatDateTime(detail.ts)}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{detail.source}</dd>
            </div>
            <div>
              <dt>Actor</dt>
              <dd>{actorLabel(detail)}</dd>
            </div>
            <div>
              <dt>Result</dt>
              <dd>{detail.result ?? '—'}</dd>
            </div>
            <div>
              <dt>Code</dt>
              <dd>{detail.code ?? '—'}</dd>
            </div>
            <div>
              <dt>Target path</dt>
              <dd>{detail.target?.path ?? '—'}</dd>
            </div>
            <div>
              <dt>Request ID</dt>
              <dd>{detail.requestId ?? '—'}</dd>
            </div>
            <div>
              <dt>Key</dt>
              <dd>{detail.key}</dd>
            </div>
          </dl>
          {detail.meta && Object.keys(detail.meta).length > 0 && (
            <>
              <h3 style={{ fontSize: 13, marginTop: 16, marginBottom: 8 }}>Metadata</h3>
              <pre className="code-block">{JSON.stringify(detail.meta, null, 2)}</pre>
            </>
          )}
          <div className="modal__footer">
            <Button variant="secondary" onClick={() => setDetail(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
