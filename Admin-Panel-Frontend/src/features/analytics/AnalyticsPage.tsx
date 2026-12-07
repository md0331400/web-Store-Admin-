import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { formatNumber } from '../../lib/format'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { Select } from '../../components/ui/Field'
import { EmptyState, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import { Table } from '../../components/ui/Table'
import { BarChart, LineChart } from '../../components/charts/Charts'
import type { AdStats, AppAdmin, TrafficData } from '../../api/types'

type Range = '7d' | '30d' | '90d'

function landingLabel(raw: string): string {
  if (raw === '~') return '/'
  return raw.replaceAll('~', '/')
}

/** Analytics (G10 traffic, G6g ad stats, G2a top apps).
 *  Preset ranges only — G1/G10 custom ?from=&to= answers 422 (audit M-4).
 *  G10 returns server aggregates only: no per-app time series and no raw
 *  event export exist. Beacons are best-effort (audit R-17), so totals are a
 *  lower bound, not billing-grade figures. */
export function AnalyticsPage() {
  const { pushToast } = useToast()
  const [range, setRange] = useState<Range>('30d')
  const [traffic, setTraffic] = useState<TrafficData | null>(null)
  const [adStats, setAdStats] = useState<AdStats | null>(null)
  const [topApps, setTopApps] = useState<AppAdmin[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [t, a, apps] = await Promise.all([
        api.getTraffic(range),
        api.getAdStats(range),
        api.listApps({ sort: 'downloads', limit: 5 }),
      ])
      setTraffic(t)
      setAdStats(a)
      setTopApps(apps.items)
      setStatus('ready')
    } catch (err) {
      setError(userMessage(err))
      setRequestId(err instanceof ApiError ? err.requestId : undefined)
      setStatus('error')
    }
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  const conversionRate = useMemo(() => {
    if (!traffic || traffic.visits.total === 0) return 0
    return (traffic.signups.inRangeCount / traffic.visits.total) * 100
  }, [traffic])

  const visitsBySource = useMemo(
    () =>
      Object.entries(traffic?.visits.bySource ?? {})
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value),
    [traffic],
  )
  const visitsByLanding = useMemo(
    () =>
      Object.entries(traffic?.visits.byLanding ?? {})
        .map(([label, value]) => ({ label: landingLabel(label), value }))
        .sort((a, b) => b.value - a.value),
    [traffic],
  )
  const downloadsBySource = useMemo(
    () =>
      Object.entries(traffic?.visits.downloadsBySource ?? {})
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value),
    [traffic],
  )
  const dailyAdImpressions = useMemo(
    () => (adStats?.daily ?? []).map((d) => ({ label: d.day, value: d.impressions })),
    [adStats],
  )

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Analytics</h1>
          <p>Traffic aggregates (G10) and ad impressions (G6g). {traffic?.label ?? ''}</p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <Select aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value as Range)}>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      <InfoNote>
        Analytics beacons are best-effort (audit R-17): totals are a lower bound, not exact
        figures. Only preset ranges are offered — a custom date range answers 422 (audit M-4).
        There is no per-app time-series endpoint; the top-apps table below is ranked by total
        downloads (G2a).
        {isMockMode && ' In mock mode the traffic aggregates always cover the last 30 days of sample data, whichever range is selected.'}
      </InfoNote>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && (
        <ErrorState
          message={error}
          requestId={requestId}
          onRetry={() => {
            pushToast('info', 'Retrying analytics…')
            void load()
          }}
        />
      )}

      {status === 'ready' && traffic && (
        <>
          <div className="stat-grid">
            <StatCard label="Visits" value={formatNumber(traffic.visits.total)} sub={`${traffic.range} · by source below`} />
            <StatCard label="Downloads" value={formatNumber(traffic.visits.downloads)} sub="Count-on-click, backend-owned" />
            <StatCard label="Signups in range" value={formatNumber(traffic.signups.inRangeCount)} sub={`${traffic.signups.attributed} attributed, ${traffic.signups.legacy} legacy`} />
            <StatCard label="Signup conversion" value={`${conversionRate.toFixed(1)}%`} sub="Signups ÷ visits" />
          </div>

          {traffic.visits.total === 0 && topApps.length === 0 ? (
            <Card>
              <EmptyState
                title="No traffic in this range"
                description="No visits, downloads, or signups were recorded for the selected range. Try a longer range."
              />
            </Card>
          ) : (
            <>
              <div className="grid-2">
                <Card title="Visits by source" subtitle="G10 · visits.bySource">
                  {visitsBySource.length === 0 ? (
                    <EmptyState title="No source data" description="No visits were attributed to a source in this range." />
                  ) : (
                    <BarChart data={visitsBySource} ariaLabel="Visits by traffic source" />
                  )}
                </Card>
                <Card title="Visits by landing page" subtitle="G10 · visits.byLanding">
                  {visitsByLanding.length === 0 ? (
                    <EmptyState title="No landing data" description="No visits were attributed to a landing page in this range." />
                  ) : (
                    <BarChart data={visitsByLanding} ariaLabel="Visits by landing page" />
                  )}
                </Card>
              </div>

              <div className="grid-2">
                <Card title="Daily ad impressions" subtitle="G6g · daily">
                  {dailyAdImpressions.length === 0 ? (
                    <EmptyState title="No ad impressions" description="No ad impressions were recorded in this range." />
                  ) : (
                    <LineChart data={dailyAdImpressions} ariaLabel="Daily ad impressions" />
                  )}
                </Card>
                <Card title="Downloads by source" subtitle="G10 · visits.downloadsBySource">
                  {downloadsBySource.length === 0 ? (
                    <EmptyState title="No download data" description="No downloads were attributed to a source in this range." />
                  ) : (
                    <BarChart data={downloadsBySource} ariaLabel="Downloads by traffic source" />
                  )}
                </Card>
              </div>

              <Card title="Conversion by source" subtitle="G10 · conversion">
                {traffic.conversion.length === 0 ? (
                  <EmptyState title="No conversion data" description="No source recorded both visits and signups in this range." />
                ) : (
                  <Table ariaLabel="Conversion by source">
                    <thead>
                      <tr>
                        <th scope="col">Source</th>
                        <th scope="col" className="table__num">Visits</th>
                        <th scope="col" className="table__num">Signups</th>
                        <th scope="col" className="table__num">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {traffic.conversion.map((row) => (
                        <tr key={row.source}>
                          <td className="table__cell-main">{row.source}</td>
                          <td className="table__num">{formatNumber(row.visits)}</td>
                          <td className="table__num">{formatNumber(row.signups)}</td>
                          <td className="table__num">{row.rate.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Card>

              <Card title="Top apps by downloads" subtitle="G2a · sorted by downloads">
                {topApps.length === 0 ? (
                  <EmptyState
                    title="No apps yet"
                    description="Add your first app to see it ranked here."
                    action={<Link className="btn btn--primary" to="/apps/new">Add app</Link>}
                  />
                ) : (
                  <Table ariaLabel="Top apps by downloads">
                    <thead>
                      <tr>
                        <th scope="col">App</th>
                        <th scope="col" className="table__num">Downloads</th>
                        <th scope="col" className="table__num">Rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topApps.map((app) => (
                        <tr key={app.key}>
                          <td>
                            <Link to={`/apps/${app.key}`} className="table__cell-main">{app.name}</Link>
                            <div className="table__cell-sub">{app.category}</div>
                          </td>
                          <td className="table__num">{formatNumber(app.downloads)}</td>
                          <td className="table__num">
                            {app.rating.average === null ? '—' : `${app.rating.average.toFixed(1)} (${app.rating.count})`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Card>

              <Card title="Visitors summary" subtitle="G10 · signups by source and type">
                <div className="kv-list">
                  <div className="kv-list__row">
                    <span>Total visitors in range</span>
                    <strong>{formatNumber(traffic.visits.total)}</strong>
                  </div>
                  <div className="kv-list__row">
                    <span>Signups by source</span>
                    <strong>
                      {Object.entries(traffic.signups.bySource)
                        .map(([s, n]) => `${s}: ${n}`)
                        .join(', ') || '—'}
                    </strong>
                  </div>
                  <div className="kv-list__row">
                    <span>Signups by type</span>
                    <strong>
                      {Object.entries(traffic.signups.byType)
                        .map(([s, n]) => `${s}: ${n}`)
                        .join(', ') || '—'}
                    </strong>
                  </div>
                  <div className="kv-list__row">
                    <span>Total ad impressions</span>
                    <strong>{formatNumber(adStats?.total ?? 0)}</strong>
                  </div>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
