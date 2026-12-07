import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Megaphone, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { AD_SLOTS } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { SearchInput, Select } from '../../components/ui/Field'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import { Badge, EmptyState, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { Pagination, Table } from '../../components/ui/Table'
import type { AdAdmin, AdStats } from '../../api/types'

const PAGE_SIZE = 10

/** Advertisements (G6a list, G6d toggle, G6e delete, G6g stats).
 *  G6a pagination is broken in the backend (audit M-3): nextCursor is always
 *  null and the list caps at 200 items, so this page paginates client-side
 *  over the fetched page and labels the cap. Ad code is shown as escaped
 *  text only — it is never executed in the panel. */
export function AdsPage() {
  const { pushToast } = useToast()
  const [ads, setAds] = useState<AdAdmin[]>([])
  const [stats, setStats] = useState<AdStats | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)
  const [search, setSearch] = useState('')
  const [slotFilter, setSlotFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [codeAd, setCodeAd] = useState<AdAdmin | null>(null)
  const [deleteAd, setDeleteAd] = useState<AdAdmin | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [list, adStats] = await Promise.all([api.listAds({ limit: 200 }), api.getAdStats('30d')])
      setAds(list.items)
      setStats(adStats)
      setStatus('ready')
    } catch (err) {
      setError(userMessage(err))
      setRequestId(err instanceof ApiError ? err.requestId : undefined)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const impressionsByAd = useMemo(() => {
    const map = new Map<string, number>()
    for (const leader of stats?.leaders ?? []) map.set(leader.adKey, leader.impressions)
    return map
  }, [stats])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ads.filter((ad) => {
      if (q && !ad.name.toLowerCase().includes(q)) return false
      if (slotFilter !== 'all' && !ad.placements.includes(slotFilter)) return false
      if (statusFilter === 'enabled' && !ad.enabled) return false
      if (statusFilter === 'disabled' && ad.enabled) return false
      return true
    })
  }, [ads, search, slotFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const enabledCount = ads.filter((a) => a.enabled).length
  const topSlot = stats?.perSlot?.length ? [...stats.perSlot].sort((a, b) => b.impressions - a.impressions)[0] : null

  async function handleToggle(ad: AdAdmin) {
    setBusyKey(ad.key)
    try {
      const updated = await api.toggleAd(ad.key, !ad.enabled)
      setAds((list) => list.map((a) => (a.key === ad.key ? updated : a)))
      pushToast('success', updated.enabled ? `Ad "${ad.name}" enabled.` : `Ad "${ad.name}" disabled.`)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDelete() {
    if (!deleteAd) return
    setDeleting(true)
    try {
      await api.deleteAd(deleteAd.key)
      setAds((list) => list.filter((a) => a.key !== deleteAd.key))
      pushToast('success', `Ad "${deleteAd.name}" deleted.`)
      setDeleteAd(null)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Advertisements</h1>
          <p>Manage storefront ads (G6). Ad code is shown as text only and never runs in this panel.</p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
            Refresh
          </Button>
          <Link className="btn btn--primary btn--sm" to="/ads/new">
            <Plus size={14} aria-hidden="true" /> New ad
          </Link>
        </div>
      </div>

      {stats && (
        <div className="stat-grid">
          <StatCard label="Total impressions" value={formatNumber(stats.total)} sub="All slots, last 30 days (G6g)" icon={<Megaphone size={16} />} />
          <StatCard label="Ads" value={formatNumber(ads.length)} sub={`${enabledCount} enabled, ${ads.length - enabledCount} disabled`} />
          <StatCard label="Top slot" value={topSlot ? topSlot.slot : '—'} sub={topSlot ? `${formatNumber(topSlot.impressions)} impressions` : 'No impressions yet'} />
          <StatCard label="Ads per slot (max)" value="—" sub="Set in Store Settings (G6f, 1–3)" />
        </div>
      )}

      <InfoNote>
        G6a pagination is broken in the backend (M-3): <code>nextCursor</code> is always null and the list
        caps at 200 ads. This page paginates client-side over the fetched ads and shows up to 200.
        No scheduling, expiry, or preview endpoints exist — those are not supported by the backend.
      </InfoNote>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState message={error} requestId={requestId} onRetry={() => void load()} />}

      {status === 'ready' && (
        <>
          <div className="toolbar">
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search ads by name…" label="Search ads" />
            <Select aria-label="Filter by slot" value={slotFilter} onChange={(e) => { setSlotFilter(e.target.value); setPage(1) }}>
              <option value="all">All slots</option>
              {AD_SLOTS.map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </Select>
            <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
              <option value="all">All statuses</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                title={ads.length === 0 ? 'No ads yet' : 'No ads match the filters'}
                description={ads.length === 0 ? 'Create your first ad to show it in a storefront slot.' : 'Try a different search or filter.'}
                action={ads.length === 0 ? <Link className="btn btn--primary" to="/ads/new">Create ad</Link> : undefined}
              />
            </Card>
          ) : (
            <>
              <Table ariaLabel="Advertisements">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Slots</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="table__num">Impressions</th>
                    <th scope="col">Updated</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((ad) => (
                    <tr key={ad.key}>
                      <td>
                        <div className="table__cell-main">{ad.name}</div>
                        <div className="table__cell-sub">{ad.key}</div>
                      </td>
                      <td>
                        {ad.placements.map((slot) => (
                          <span key={slot}> <Badge tone="default">{slot}</Badge></span>
                        ))}
                      </td>
                      <td>
                        {ad.enabled ? <Badge tone="success">Enabled</Badge> : <Badge tone="muted">Disabled</Badge>}
                      </td>
                      <td className="table__num">{formatNumber(impressionsByAd.get(ad.key) ?? 0)}</td>
                      <td>{formatDateTime(ad.updatedAt)}</td>
                      <td>
                        <div className="table__actions">
                          <Button variant="ghost" size="sm" icon={<Eye size={14} />} onClick={() => setCodeAd(ad)}>
                            Code
                          </Button>
                          <Link className="btn btn--ghost btn--sm" to={`/ads/${ad.key}/edit`}>
                            <Pencil size={14} aria-hidden="true" /> Edit
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={busyKey === ad.key}
                            onClick={() => void handleToggle(ad)}
                          >
                            {ad.enabled ? 'Disable' : 'Enable'}
                          </Button>
                          <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setDeleteAd(ad)}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={page} totalPages={totalPages} onPage={setPage} totalItems={filtered.length} pageSize={PAGE_SIZE} />
            </>
          )}
        </>
      )}

      {codeAd && (
        <Modal title={`Ad code — ${codeAd.name}`} onClose={() => setCodeAd(null)} wide>
          <p className="confirm-dialog__message">
            This is the raw stored ad-network code, shown as escaped text only. It is never injected
            into this panel — the storefront renderer parses it server-side (contract §4).
          </p>
          <pre className="code-block">{codeAd.code}</pre>
          <div className="modal__footer">
            <Button variant="secondary" onClick={() => setCodeAd(null)}>Close</Button>
          </div>
        </Modal>
      )}

      {deleteAd && (
        <ConfirmDialog
          title="Delete ad"
          message={
            <>
              <span>
                Delete the ad <strong>{deleteAd.name}</strong>? It will stop showing in its slots
                ({deleteAd.placements.join(', ')}) and its recorded impressions stay in the stats.
              </span>
              <span>This cannot be undone.</span>
            </>
          }
          confirmLabel="Delete ad"
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteAd(null)}
        />
      )}
    </div>
  )
}
