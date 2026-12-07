import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, RefreshCw, Trash2 } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { GATED_CAPABILITIES } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input, SearchInput } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Badge, CapabilityNote, EmptyState, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { Table } from '../../components/ui/Table'
import type { VisitorAdmin } from '../../api/types'

const PAGE_SIZE = 20

/** Visitors (G8a list, G8e delete-all).
 *  Masked by default. Unmasked reads need `analytics:read-unmasked` and all
 *  deletes need `analytics:write` — neither is in the default capability set,
 *  so those controls render disabled with a CapabilityNote (never hidden,
 *  never bypassed). The `visitors` node is legacy/frozen (audit R-13): no new
 *  records are written by the current backend, so the list may be stale. */
export function VisitorsPage() {
  const { pushToast } = useToast()
  const { hasCapability } = useAuth()
  const canDelete = hasCapability(GATED_CAPABILITIES.analyticsWrite)
  const canUnmask = hasCapability(GATED_CAPABILITIES.analyticsReadUnmasked)

  const [visitors, setVisitors] = useState<VisitorAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)

  const load = useCallback(
    async (cursor: string | undefined) => {
      setStatus('loading')
      setError('')
      try {
        const res = await api.listVisitors({
          from: from || undefined,
          to: to || undefined,
          limit: PAGE_SIZE,
          cursor,
        })
        setVisitors(res.items)
        setTotal(res.meta.total ?? res.items.length)
        setNextCursor(res.meta.nextCursor)
        setStatus('ready')
      } catch (err) {
        setError(userMessage(err))
        setRequestId(err instanceof ApiError ? err.requestId : undefined)
        setStatus('error')
      }
    },
    [from, to],
  )

  useEffect(() => {
    void load(cursors[page - 1])
  }, [page, from, to, cursors, load])

  function resetFilters() {
    setFrom('')
    setTo('')
    setSearch('')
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

  // G8a has no search param — search filters only the loaded page.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return visitors
    return visitors.filter((v) =>
      [v.name, v.email, v.device, v.browser].some((f) => (f ?? '').toLowerCase().includes(q)),
    )
  }, [visitors, search])

  async function handleDeleteAll() {
    setDeletingAll(true)
    try {
      const res = await api.deleteAllVisitors()
      pushToast('success', `Deleted ${formatNumber(res.deleted)} visitor records.`)
      setConfirmDeleteAll(false)
      setPage(1)
      setCursors([undefined])
      await load(undefined)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setDeletingAll(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Visitors &amp; Traffic</h1>
          <p>Legacy visitor records (G8). Fields are masked by default.</p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load(cursors[page - 1])}>
            Refresh
          </Button>
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 size={14} />}
            disabled={!canDelete}
            title={canDelete ? 'Delete all visitor records' : `Requires ${GATED_CAPABILITIES.analyticsWrite}`}
            onClick={() => setConfirmDeleteAll(true)}
          >
            Delete all visitors
          </Button>
        </div>
      </div>

      <InfoNote>
        The <code>visitors</code> node is legacy / frozen (audit R-13) — the current backend writes
        traffic to <code>analytics/daily</code>, not here, so this list may be stale or empty.
        See Analytics for current traffic aggregates.
      </InfoNote>

      {!canUnmask && (
        <CapabilityNote capability={GATED_CAPABILITIES.analyticsReadUnmasked}>
          Unmasked visitor data is disabled for this admin. Every honoured unmasked read is
          audit-logged by the backend.
        </CapabilityNote>
      )}
      {!canDelete && (
        <CapabilityNote capability={GATED_CAPABILITIES.analyticsWrite}>
          Visitor deletes (single, history, and delete-all) are disabled for this admin.
        </CapabilityNote>
      )}

      <Card>
        <div className="toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search loaded page (name, email, device)…" label="Search visitors" />
          <Field label="From" htmlFor="visitors-from">
            <Input id="visitors-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); setCursors([undefined]) }} />
          </Field>
          <Field label="To" htmlFor="visitors-to">
            <Input id="visitors-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); setCursors([undefined]) }} />
          </Field>
          <label className="checkbox-row" htmlFor="visitors-unmasked" title={canUnmask ? '' : `Requires ${GATED_CAPABILITIES.analyticsReadUnmasked}`}>
            <input id="visitors-unmasked" type="checkbox" disabled={!canUnmask} checked={false} readOnly />
            <span>
              Show unmasked data
              <small>{canUnmask ? 'Unmasked reads are audit-logged.' : 'Disabled — capability not granted.'}</small>
            </span>
          </label>
          <Button variant="ghost" size="sm" onClick={resetFilters}>Clear filters</Button>
        </div>
      </Card>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState message={error} requestId={requestId} onRetry={() => void load(cursors[page - 1])} />}

      {status === 'ready' && (
        <>
          {visible.length === 0 ? (
            <Card>
              <EmptyState
                title={visitors.length === 0 ? 'No visitor records' : 'No visitors match the search'}
                description={
                  visitors.length === 0
                    ? 'The legacy visitors node has no records in range. New traffic is recorded in analytics/daily instead.'
                    : 'Try a different search term.'
                }
              />
            </Card>
          ) : (
            <>
              <Table ariaLabel="Visitors">
                <thead>
                  <tr>
                    <th scope="col">Visitor</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Device</th>
                    <th scope="col">Last visit</th>
                    <th scope="col" className="table__num">Visits</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((v) => (
                    <tr key={v.key}>
                      <td>
                        <div className="table__cell-main">{v.name ?? '—'}</div>
                        <div className="table__cell-sub"><Badge tone="muted">Masked</Badge></div>
                      </td>
                      <td>{v.email ?? '—'}</td>
                      <td>{v.phone ?? '—'}</td>
                      <td>
                        <div>{v.device ?? '—'}</div>
                        <div className="table__cell-sub">{v.browser ?? ''}</div>
                      </td>
                      <td>{formatDateTime(v.lastVisit)}</td>
                      <td className="table__num">{formatNumber(v.visits ?? 0)}</td>
                      <td>
                        <div className="table__actions">
                          <Link className="btn btn--ghost btn--sm" to={`/visitors/${v.key}`}>
                            <Eye size={14} aria-hidden="true" /> View
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <nav className="pagination" aria-label="Pagination">
                <span className="pagination__info">
                  Page {page} of {totalPages} — {formatNumber(total)} visitors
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

      {confirmDeleteAll && (
        <ConfirmDialog
          title="Delete ALL visitors"
          message={
            <>
              <span>
                This permanently deletes <strong>all {formatNumber(total)} visitor records</strong> from the
                legacy <code>visitors</code> node. It cannot be undone.
              </span>
              <span>
                Export a backup first from the Export card in <Link to="/settings">Store Settings</Link> (G11) —
                and remember that export is a secondary snapshot, not a restore point.
              </span>
            </>
          }
          confirmLabel="Delete all visitors"
          requireText="DELETE"
          requireHint='Type "DELETE" to confirm'
          loading={deletingAll}
          onConfirm={() => void handleDeleteAll()}
          onCancel={() => setConfirmDeleteAll(false)}
        />
      )}
    </div>
  )
}
