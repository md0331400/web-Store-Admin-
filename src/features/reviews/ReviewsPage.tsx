// Reviews list (G4a) + delete (G4b). Nothing else exists on the backend:
// no approve / hide / reply / bulk actions, no single-review GET, no
// review-stats endpoint.
// Defect M-3: G4a pagination is broken — `nextCursor` is always null and
// the list caps at 200 items. The UI fetches the (up-to-200) list once,
// filters and paginates client-side, and labels the cap.

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatNumber, formatRating } from '../../lib/format'
import type { ReviewAdmin } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { SearchInput, Select } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Pagination, Table } from '../../components/ui/Table'
import {
  Badge,
  CapabilityNote,
  EmptyState,
  ErrorState,
  InfoNote,
  MockBadge,
  Skeleton,
} from '../../components/ui/States'

const PAGE_SIZE = 10

type LoadState = 'loading' | 'ready' | 'error'

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5 stars`} style={{ whiteSpace: 'nowrap' }}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={13}
          aria-hidden="true"
          fill={i < rating ? 'currentColor' : 'none'}
          style={{ display: 'inline-block', verticalAlign: 'text-bottom' }}
        />
      ))}
    </span>
  )
}

export function ReviewsPage() {
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()
  const canDelete = hasCapability('reports:write')

  const [all, setAll] = useState<ReviewAdmin[]>([])
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [retryTick, setRetryTick] = useState(0)

  const [q, setQ] = useState('')
  const [appKey, setAppKey] = useState('')
  const [rating, setRating] = useState('')
  const [page, setPage] = useState(1)
  const [deleteTarget, setDeleteTarget] = useState<ReviewAdmin | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadState('loading')
      try {
        // M-3: one fetch returns up to 200 reviews; there is no next page.
        const res = await api.listReviews()
        if (cancelled) return
        setAll(res.items)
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
  }, [retryTick])

  // New filters start back on page 1.
  useEffect(() => {
    setPage(1)
  }, [q, appKey, rating])

  const appOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of all) map.set(r.appKey, r.appName ?? r.appKey)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [all])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return all.filter((r) => {
      if (appKey && r.appKey !== appKey) return false
      if (rating && String(r.rating) !== rating) return false
      if (
        needle &&
        !`${r.comment} ${r.userName ?? ''} ${r.appName ?? ''}`.toLowerCase().includes(needle)
      ) {
        return false
      }
      return true
    })
  }, [all, q, appKey, rating])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const stats = useMemo(() => {
    if (all.length === 0) return { average: null, fiveStar: 0 }
    const sum = all.reduce((s, r) => s + r.rating, 0)
    return {
      average: sum / all.length,
      fiveStar: all.filter((r) => r.rating === 5).length,
    }
  }, [all])

  const hasFilters = q.trim() !== '' || appKey !== '' || rating !== ''
  const clearFilters = () => {
    setQ('')
    setAppKey('')
    setRating('')
  }

  async function doDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteReview(deleteTarget.appKey, deleteTarget.reviewId)
      setAll((prev) => prev.filter((r) => r.reviewId !== deleteTarget.reviewId))
      pushToast('success', 'Review deleted.')
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  return (
    <>
      <div className="page__header">
        <div>
          <h1>Reviews</h1>
          <p>App reviews from users. Reviews can only be listed and deleted.</p>
        </div>
        <MockBadge />
      </div>
      <InfoNote>
        Showing up to 200 most recent reviews — older reviews need the backend pagination fix (defect
        M-3). Filters apply to the loaded reviews.
      </InfoNote>
      <InfoNote>
        Approve / hide / reply are not supported by the backend — this module lists and deletes only.
      </InfoNote>
      {!canDelete && (
        <CapabilityNote capability="reports:write">Deleting reviews is disabled for this admin.</CapabilityNote>
      )}

      {loadState === 'loading' && (
        <>
          <Skeleton lines={3} />
          <Skeleton lines={6} />
        </>
      )}
      {loadState === 'error' && (
        <ErrorState message={errorMsg} requestId={requestId} onRetry={() => setRetryTick((t) => t + 1)} />
      )}
      {loadState === 'ready' && (
        <>
          <div className="toolbar" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            <StatCard label="Loaded reviews" value={formatNumber(all.length)} sub="From the loaded list only" />
            <StatCard
              label="Average rating"
              value={formatRating(stats.average)}
              sub="From the loaded reviews only"
            />
            <StatCard label="5-star reviews" value={formatNumber(stats.fiveStar)} sub="From the loaded reviews only" />
          </div>

          <div className="toolbar">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search review text, reviewer or app…"
              label="Search reviews"
            />
            <Select aria-label="App filter" value={appKey} onChange={(e) => setAppKey(e.target.value)}>
              <option value="">All apps</option>
              {appOptions.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </Select>
            <Select aria-label="Rating filter" value={rating} onChange={(e) => setRating(e.target.value)}>
              <option value="">All ratings</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
              <option value="2">2 stars</option>
              <option value="1">1 star</option>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No reviews found"
              description={
                hasFilters
                  ? 'Nothing matches the current filters. Try clearing them.'
                  : 'No reviews have been submitted yet.'
              }
              action={
                hasFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card>
              <Table ariaLabel="Reviews">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Reviewer</th>
                    <th>Rating</th>
                    <th>Review</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((r) => (
                    <tr key={r.reviewId}>
                      <td>
                        <Link to={`/apps/${r.appKey}`}>{r.appName ?? r.appKey}</Link>
                      </td>
                      <td>
                        {r.userId ? (
                          <Link to={`/users/${r.userId}`}>{r.userName ?? '—'}</Link>
                        ) : (
                          (r.userName ?? '—')
                        )}
                      </td>
                      <td>
                        <Stars rating={r.rating} /> {r.rating}
                      </td>
                      <td title={r.comment}>{r.comment.length > 120 ? `${r.comment.slice(0, 119)}…` : r.comment}</td>
                      <td>{formatDate(r.date)}</td>
                      <td>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(r)}
                          disabled={!canDelete}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination
                page={page}
                totalPages={totalPages}
                onPage={setPage}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
              />
            </Card>
          )}
          {filtered.length > 0 && <Badge tone="muted">{formatNumber(filtered.length)} review(s) loaded</Badge>}
        </>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete review?"
          message={
            <>
              Delete this {deleteTarget.rating}-star review of{' '}
              <strong>{deleteTarget.appName ?? deleteTarget.appKey}</strong> by{' '}
              <strong>{deleteTarget.userName ?? 'a user'}</strong>? This cannot be undone. Deleting a
              review does <strong>not</strong> delete its auto-review report.
            </>
          }
          confirmLabel="Delete review"
          loading={deleting}
          onConfirm={() => void doDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  )
}
