// Reports list (G5a) — status + type filters (server-side), search over
// the loaded page, cursor pagination. Every C1 review submission creates
// an `auto_review` report server-side; deleting a review does NOT delete
// its auto-report.

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flag } from 'lucide-react'
import { api } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatNumber } from '../../lib/format'
import type { ReportAdmin } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { SearchInput, Select } from '../../components/ui/Field'
import { Pagination, Table } from '../../components/ui/Table'
import {
  Badge,
  EmptyState,
  ErrorState,
  InfoNote,
  MockBadge,
  Skeleton,
} from '../../components/ui/States'

const PAGE_SIZE = 20

type StatusFilter = 'all' | 'open' | 'resolved' | 'spam'
type LoadState = 'loading' | 'ready' | 'error'

function statusTone(status: ReportAdmin['status']): 'warning' | 'success' | 'danger' {
  if (status === 'open') return 'warning'
  if (status === 'spam') return 'danger'
  return 'success'
}

export function ReportsPage() {
  const [status, setStatus] = useState<StatusFilter>('all')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [cursorStack, setCursorStack] = useState<(string | undefined)[]>([undefined])
  const [items, setItems] = useState<ReportAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [retryTick, setRetryTick] = useState(0)

  // A new filter starts back on page 1.
  useEffect(() => {
    setPage(1)
    setCursorStack([undefined])
  }, [status, type])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadState('loading')
      try {
        // cursorStack is read for the current page only; it is updated by
        // a previous load before the user can turn the page.
        const cursor = cursorStack[page - 1]
        const res = await api.listReports({
          status: status === 'all' ? undefined : status,
          type: type || undefined,
          limit: PAGE_SIZE,
          cursor,
        })
        if (cancelled) return
        setItems(res.items)
        const totalCount = res.meta.total ?? res.items.length
        setTotal(totalCount)
        setTotalPages(Math.max(1, Math.ceil(totalCount / PAGE_SIZE)))
        if (res.meta.nextCursor) {
          const nextCursor = res.meta.nextCursor
          setCursorStack((prev) => {
            if (prev[page] === nextCursor) return prev
            const next = [...prev]
            next[page] = nextCursor
            return next
          })
        }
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
    // NOTE: cursorStack is intentionally not a dep — it is read for the
    // current page only and is updated by a previous load before the
    // user can turn the page.
  }, [status, type, page, retryTick])

  // Search applies to the loaded page only (no `q` param on G5a).
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return items
    return items.filter((r) =>
      `${r.subject} ${r.message} ${r.username ?? ''} ${r.appName ?? ''}`.toLowerCase().includes(needle),
    )
  }, [items, q])

  // Status counts from the loaded page (only meaningful unfiltered).
  const pageCounts = useMemo(() => {
    const counts = { open: 0, resolved: 0, spam: 0 }
    for (const r of items) counts[r.status] += 1
    return counts
  }, [items])

  const hasFilters = q.trim() !== '' || status !== 'all' || type !== ''
  const clearFilters = () => {
    setQ('')
    setStatus('all')
    setType('')
  }

  return (
    <>
      <div className="page__header">
        <div>
          <h1>Reports</h1>
          <p>Reports about apps and reviews. Every review submission creates an auto-review report.</p>
        </div>
        <MockBadge />
      </div>
      <InfoNote>
        <code>auto_review</code> reports are created automatically with every review submission — they are
        the review signal. Deleting a review does not delete its auto-review report. See also{' '}
        <Link to="/reviews">Reviews</Link>.
      </InfoNote>

      <div className="toolbar">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search subject, message or reporter…"
          label="Search reports"
        />
        <Select
          aria-label="Status filter"
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFilter)}
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="spam">Spam</option>
        </Select>
        <Select aria-label="Type filter" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          <option value="auto_review">auto_review</option>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
      {q.trim() !== '' && (
        <InfoNote>Search applies to the loaded page only — G5a has no search parameter.</InfoNote>
      )}

      {loadState === 'loading' && <Skeleton lines={6} />}
      {loadState === 'error' && (
        <ErrorState message={errorMsg} requestId={requestId} onRetry={() => setRetryTick((t) => t + 1)} />
      )}
      {loadState === 'ready' && items.length === 0 && (
        <EmptyState
          title="No reports found"
          description={
            hasFilters
              ? 'Nothing matches the current search or filter. Try clearing them.'
              : 'No reports have been submitted yet.'
          }
          icon={<Flag size={28} aria-hidden="true" />}
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      )}
      {loadState === 'ready' && items.length > 0 && (
        <>
          {status === 'all' && type === '' && (
            <div className="toolbar" aria-label="Report counts on this page">
              <Badge tone="warning">{formatNumber(pageCounts.open)} open</Badge>
              <Badge tone="success">{formatNumber(pageCounts.resolved)} resolved</Badge>
              <Badge tone="danger">{formatNumber(pageCounts.spam)} spam</Badge>
              <span className="field__hint">Counts are from the loaded page.</span>
            </div>
          )}
          {visible.length === 0 ? (
            <EmptyState
              title="No reports match the search"
              description="Nothing on this page matches the search text. Try clearing it."
              action={
                <Button variant="outline" size="sm" onClick={() => setQ('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <Card>
              <Table ariaLabel="Reports">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Target</th>
                    <th>Reporter</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.key}>
                      <td>
                        <Link to={`/reports/${r.key}`}>{r.subject}</Link>
                      </td>
                      <td>
                        <code>{r.type}</code>
                      </td>
                      <td>
                        <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      </td>
                      <td>{r.appName ?? '—'}</td>
                      <td>{r.username ?? '—'}</td>
                      <td>{formatDate(r.timestamp)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination
                page={page}
                totalPages={totalPages}
                onPage={setPage}
                totalItems={total}
                pageSize={PAGE_SIZE}
              />
            </Card>
          )}
        </>
      )}
    </>
  )
}
