// Applications list — /apps (contract G2a, plan §4.2).
// Server-side: search (q, name/package), sort, cursor pagination (limit 200,
// followed until nextCursor is null so the full catalogue is loaded).
// Client-side (labelled as such): the `published` filter is dead on the
// backend (audit M-2 — the mock adapter intentionally does NOT apply it),
// and G2a has no category parameter, so both filters run over the fetched
// page and are paginated locally (10 per page).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus, RefreshCw, SearchX } from 'lucide-react'
import { api } from '../../api'
import { APP_CATEGORIES } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatNumber, formatRating } from '../../lib/format'
import type { AppAdmin, AppListParams } from '../../api/types'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { SearchInput, Select } from '../../components/ui/Field'
import {
  Badge,
  CapabilityNote,
  EmptyState,
  ErrorState,
  InfoNote,
  MockBadge,
  Skeleton,
} from '../../components/ui/States'
import { Pagination, Table } from '../../components/ui/Table'
import { AppBadges, AppIcon } from './AppBits'

const PAGE_SIZE = 10
const FETCH_LIMIT = 200
const MAX_PAGES = 5

type SortKey = NonNullable<AppListParams['sort']>

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'downloads', label: 'Most downloads' },
  { value: 'rating', label: 'Highest rated' },
]

function compareApps(sort: SortKey): (a: AppAdmin, b: AppAdmin) => number {
  switch (sort) {
    case 'oldest':
      return (a, b) => a.createdAt - b.createdAt
    case 'downloads':
      return (a, b) => b.downloads - a.downloads
    case 'name':
      return (a, b) => a.name.localeCompare(b.name)
    case 'rating':
      return (a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0)
    case 'newest':
    default:
      return (a, b) => b.createdAt - a.createdAt
  }
}

function useDebouncedValue<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export function AppsListPage() {
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()
  const canWrite = hasCapability('apps:write')

  const [apps, setApps] = useState<AppAdmin[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const hasDataRef = useRef(false)
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('all')
  const [published, setPublished] = useState<'any' | 'true' | 'false'>('any')
  const [sort, setSort] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)

  const debouncedQ = useDebouncedValue(q, 350)

  const load = useCallback(async () => {
    setError(null)
    try {
      const params: AppListParams = { limit: FETCH_LIMIT, sort }
      const query = debouncedQ.trim()
      if (query) params.q = query
      const all: AppAdmin[] = []
      let cursor: string | undefined
      for (let i = 0; i < MAX_PAGES; i++) {
        const res = await api.listApps({ ...params, cursor })
        all.push(...res.items)
        if (!res.meta.nextCursor) break
        cursor = res.meta.nextCursor
      }
      // Re-sort client-side so merged pages stay in the requested order.
      all.sort(compareApps(sort))
      hasDataRef.current = true
      setApps(all)
    } catch (e) {
      const apiError = e instanceof ApiError ? e : new ApiError(0, 'unknown', userMessage(e))
      // A failed refresh keeps the stale table and toasts; only a failed
      // first load becomes the full error state.
      if (hasDataRef.current) pushToast('error', userMessage(apiError))
      else setError(apiError)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [debouncedQ, sort, pushToast])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  // Filters change → back to the first page.
  useEffect(() => {
    setPage(1)
  }, [debouncedQ, category, published, sort])

  const filtered = useMemo(() => {
    if (!apps) return []
    return apps.filter(
      (a) =>
        (category === 'all' || a.category === category) &&
        (published === 'any' || String(a.published) === published),
    )
  }, [apps, category, published])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const totalDownloads = useMemo(() => (apps ?? []).reduce((s, a) => s + a.downloads, 0), [apps])
  const filtersActive = q.trim() !== '' || category !== 'all' || published !== 'any'

  const clearFilters = () => {
    setQ('')
    setCategory('all')
    setPublished('any')
    setSort('newest')
  }

  const handleRefresh = () => {
    setRefreshing(true)
    void load()
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Applications</h1>
          <p>
            {apps === null
              ? 'Apps published on the storefront.'
              : `${formatNumber(apps.length)} apps · ${formatNumber(totalDownloads)} total downloads`}
          </p>
        </div>
        <div className="toolbar">
          <MockBadge />
          {canWrite ? (
            <Link className="btn btn--primary btn--md" to="/apps/new">
              <PackagePlus size={16} aria-hidden="true" /> Add app
            </Link>
          ) : (
            <CapabilityNote capability="apps:write">Ask the owner to grant it.</CapabilityNote>
          )}
        </div>
      </div>

      <div className="toolbar" role="search">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search by name or package…"
          label="Search apps by name or package"
        />
        <Select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All categories</option>
          {APP_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by published status"
          value={published}
          onChange={(e) => setPublished(e.target.value as 'any' | 'true' | 'false')}
        >
          <option value="any">Published: all</option>
          <option value="true">Published only</option>
          <option value="false">Unpublished only</option>
        </Select>
        <Select aria-label="Sort apps" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Button variant="outline" size="sm" onClick={handleRefresh} loading={refreshing} icon={<RefreshCw size={14} />}>
          Refresh
        </Button>
      </div>

      <InfoNote>
        Published filter is applied locally — the backend ignores it. Category is filtered locally too —
        G2a has no category parameter.
      </InfoNote>

      {loading && apps === null && <Skeleton lines={8} />}

      {error && apps === null && (
        <div>
          <ErrorState
            message={
              error.status === 429 && error.retryAfterSeconds
                ? `Too many requests. Try again in ${error.retryAfterSeconds} s.`
                : userMessage(error)
            }
            requestId={error.requestId}
            onRetry={() => {
              setLoading(true)
              void load()
            }}
          />
          {error.status === 401 && (
            <p style={{ marginTop: 12 }}>
              Your session expired — <Link to="/login">sign in again</Link>.
            </p>
          )}
          {error.status === 403 && (
            <CapabilityNote capability="apps:read">Your session lacks this capability.</CapabilityNote>
          )}
        </div>
      )}

      {!loading && apps !== null && apps.length === 0 && !filtersActive && (
        <EmptyState
          title="No apps yet"
          description="The store is empty. Add your first app — the create form requires a package name, version code and version name."
          icon={<PackagePlus size={28} aria-hidden="true" />}
          action={
            canWrite ? (
              <Link className="btn btn--primary" to="/apps/new">
                Add your first app
              </Link>
            ) : undefined
          }
        />
      )}

      {!loading && apps !== null && filtered.length === 0 && (apps.length > 0 || filtersActive) && (
        <EmptyState
          title="No apps match these filters"
          description="Try a different search term or clear the filters."
          icon={<SearchX size={28} aria-hidden="true" />}
          action={
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      )}

      {!loading && pageItems.length > 0 && (
        <>
          <Table caption="Applications" ariaLabel="Applications">
            <thead>
              <tr>
                <th scope="col">App</th>
                <th scope="col">Category</th>
                <th scope="col" className="table__num">
                  Downloads
                </th>
                <th scope="col">Rating</th>
                <th scope="col">Status</th>
                <th scope="col">Created</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((app) => (
                <tr key={app.key}>
                  <td>
                    <div className="app-cell">
                      <AppIcon app={app} />
                      <div className="table__cell-main">
                        <Link to={`/apps/${app.key}`}>{app.name}</Link>
                        <span className="table__cell-sub">{app.packageName ?? '—'}</span>
                      </div>
                    </div>
                  </td>
                  <td>{app.category}</td>
                  <td className="table__num">{formatNumber(app.downloads)}</td>
                  <td>{formatRating(app.rating.average, app.rating.count)}</td>
                  <td>
                    <AppBadges app={app} />
                  </td>
                  <td>{formatDate(app.createdAt)}</td>
                  <td>
                    <div className="table__actions">
                      <Link className="btn btn--ghost btn--sm" to={`/apps/${app.key}`}>
                        View
                      </Link>
                      {canWrite && (
                        <Link className="btn btn--outline btn--sm" to={`/apps/${app.key}/edit`}>
                          Edit
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination
            page={safePage}
            totalPages={totalPages}
            onPage={setPage}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      {!loading && apps !== null && apps.length > 0 && filtered.length > 0 && (
        <p style={{ fontSize: 12.5, color: 'var(--text-dim)' }}>
          <Badge tone="muted">
            {formatNumber(filtered.length)} of {formatNumber(apps.length)} apps
          </Badge>
        </p>
      )}
    </div>
  )
}
