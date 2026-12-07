// Users list (G3a) — masked by default, search, blocked filter, pagination.
// Defect M-2: the backend `blocked` filter is dead server-side, so the
// blocked filter is applied client-side over a fetched page and labelled.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Users as UsersIcon } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../state/auth'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatNumber } from '../../lib/format'
import type { UserAdmin } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { SearchInput, Select } from '../../components/ui/Field'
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

const PAGE_SIZE = 20
/** Fetch size used when the blocked filter is active (client-side, M-2). */
const FILTER_FETCH_LIMIT = 100

type BlockedFilter = 'all' | 'blocked' | 'active'
type LoadState = 'loading' | 'ready' | 'error'

export function UsersListPage() {
  const { hasCapability } = useAuth()
  const canWrite = hasCapability('users:write')

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [blockedFilter, setBlockedFilter] = useState<BlockedFilter>('all')
  const [page, setPage] = useState(1)
  const [cursorStack, setCursorStack] = useState<(string | undefined)[]>([undefined])
  const [items, setItems] = useState<UserAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [retryTick, setRetryTick] = useState(0)

  // Debounce the search input so each keystroke is not a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300)
    return () => clearTimeout(timer)
  }, [q])

  // A new search or filter starts back on page 1.
  useEffect(() => {
    setPage(1)
    setCursorStack([undefined])
  }, [debouncedQ, blockedFilter])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadState('loading')
      try {
        let pageItems: UserAdmin[]
        let totalCount: number
        if (blockedFilter === 'all') {
          // cursorStack is read for the current page only; it is updated by
          // a previous load before the user can turn the page.
          const cursor = cursorStack[page - 1]
          const res = await api.listUsers({
            q: debouncedQ || undefined,
            limit: PAGE_SIZE,
            cursor,
          })
          pageItems = res.items
          totalCount = res.meta.total ?? res.items.length
          if (res.meta.nextCursor) {
            const nextCursor = res.meta.nextCursor
            setCursorStack((prev) => {
              if (prev[page] === nextCursor) return prev
              const next = [...prev]
              next[page] = nextCursor
              return next
            })
          }
        } else {
          // M-2: the backend `blocked` filter is dead — fetch a page and
          // filter client-side instead.
          const res = await api.listUsers({ q: debouncedQ || undefined, limit: FILTER_FETCH_LIMIT })
          const filtered = res.items.filter((u) =>
            blockedFilter === 'blocked' ? u.blocked : !u.blocked,
          )
          totalCount = filtered.length
          pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
        }
        if (cancelled) return
        setItems(pageItems)
        setTotal(totalCount)
        setTotalPages(Math.max(1, Math.ceil(totalCount / PAGE_SIZE)))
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
  }, [debouncedQ, blockedFilter, page, retryTick])

  const hasFilters = q.trim() !== '' || blockedFilter !== 'all'
  const clearFilters = () => {
    setQ('')
    setBlockedFilter('all')
  }

  return (
    <>
      <div className="page__header">
        <div>
          <h1>Users</h1>
          <p>Registered users of Sayem WebStore. Emails and phone numbers are masked in this list.</p>
        </div>
        <div className="toolbar">
          <MockBadge />
          {canWrite ? (
            <Link className="btn btn--primary btn--md" to="/users/new">
              <Plus size={16} aria-hidden="true" /> Create user
            </Link>
          ) : (
            <Button variant="primary" disabled>
              <Plus size={16} aria-hidden="true" /> Create user
            </Button>
          )}
        </div>
      </div>
      {!canWrite && <CapabilityNote capability="users:write">Creating users is disabled.</CapabilityNote>}
      <InfoNote>
        This list is masked (G3a). Open a user to see unmasked details — that view is audit-logged by the
        backend (G3b).
      </InfoNote>
      {blockedFilter !== 'all' && (
        <InfoNote>
          Blocked filter is applied client-side to the loaded users — the backend <code>blocked</code>{' '}
          filter is broken (defect M-2).
        </InfoNote>
      )}

      <div className="toolbar">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search by name or email…"
          label="Search users"
        />
        <Select
          aria-label="Blocked filter"
          value={blockedFilter}
          onChange={(e) => setBlockedFilter(e.target.value as BlockedFilter)}
        >
          <option value="all">All users</option>
          <option value="blocked">Blocked only</option>
          <option value="active">Active only</option>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {loadState === 'loading' && <Skeleton lines={6} />}
      {loadState === 'error' && (
        <ErrorState message={errorMsg} requestId={requestId} onRetry={() => setRetryTick((t) => t + 1)} />
      )}
      {loadState === 'ready' && items.length === 0 && (
        <EmptyState
          title="No users found"
          description={
            hasFilters
              ? 'Nothing matches the current search or filter. Try clearing them.'
              : 'No users are registered yet.'
          }
          icon={<UsersIcon size={28} aria-hidden="true" />}
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : canWrite ? (
              <Link className="btn btn--primary btn--sm" to="/users/new">
                Create user
              </Link>
            ) : undefined
          }
        />
      )}
      {loadState === 'ready' && items.length > 0 && (
        <Card>
          <Table ariaLabel="Users">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Reviews</th>
                <th>Reports</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.key}>
                  <td>
                    <Link to={`/users/${u.key}`}>{u.name}</Link>
                  </td>
                  <td>{u.email ?? '—'}</td>
                  <td>{u.number ?? '—'}</td>
                  <td>
                    {u.blocked ? <Badge tone="danger">Blocked</Badge> : <Badge tone="success">Active</Badge>}
                  </td>
                  <td>{formatNumber(u.reviewCount ?? 0)}</td>
                  <td>{formatNumber(u.reportCount ?? 0)}</td>
                  <td>{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} totalItems={total} pageSize={PAGE_SIZE} />
        </Card>
      )}
    </>
  )
}
