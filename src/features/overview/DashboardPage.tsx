// Overview (Dashboard) — Phase 3.
// G1 counts (+ G2a-derived average rating, G5a open-report count), G10
// traffic, G6g ad stats, G9a recent audit. G1 polls every 60 s while the
// page is visible (config.dashboardRefreshMs); the manual Refresh button
// reloads every section. Every section has loading / data / empty / error
// (with requestId) / retry states, and refresh failures toast. MockBadge and
// the "Sample data" note mark the page as mock while VITE_API_MODE=mock.

import { useCallback, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { config } from '../../config'
import { Button } from '../../components/ui/Button'
import { MockBadge } from '../../components/ui/States'
import { userMessage } from '../../lib/errors'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { useSection } from './useSection'
import { StatCards, loadStats } from './StatCards'
import { TrafficSection } from './TrafficSection'
import { AdStatsSection } from './AdStatsSection'
import { RecentActivity } from './RecentActivity'
import { QuickLinks } from './QuickLinks'

// Preset ranges only — G1 custom ?from=&to= is a backend 422 (plan §4.1, M-4).
export type DashboardRange = '7d' | '30d' | '90d'

const RANGE_LABELS: Record<DashboardRange, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
}

export function DashboardPage() {
  const { pushToast } = useToast()
  const { hasCapability } = useAuth()
  const [range, setRange] = useState<DashboardRange>('30d')
  const [refreshSignal, setRefreshSignal] = useState(0)

  const toastBackgroundError = useCallback(
    (error: unknown) => pushToast('error', `Refresh failed: ${userMessage(error)}`),
    [pushToast],
  )

  const canReadAnalytics = hasCapability('analytics:read')
  const canReadAudit = hasCapability('audit:read')

  const stats = useSection(loadStats, `stats:${refreshSignal}`, {
    pollMs: config.dashboardRefreshMs,
    enabled: canReadAnalytics,
    capability: 'analytics:read',
    isEmpty: (d) => d.dashboard.counts.apps === 0 && d.dashboard.counts.users === 0,
    onBackgroundError: toastBackgroundError,
  })
  const traffic = useSection(() => api.getTraffic(range), `traffic:${range}:${refreshSignal}`, {
    enabled: canReadAnalytics,
    capability: 'analytics:read',
    isEmpty: (d) => d.visits.total === 0 && d.signups.inRangeCount === 0,
    onBackgroundError: toastBackgroundError,
  })
  const ads = useSection(() => api.getAdStats(range), `ads:${range}:${refreshSignal}`, {
    enabled: canReadAnalytics,
    capability: 'analytics:read',
    isEmpty: (d) => d.total === 0,
    onBackgroundError: toastBackgroundError,
  })
  const activity = useSection(() => api.listAudit({ limit: 8 }), `activity:${refreshSignal}`, {
    enabled: canReadAudit,
    capability: 'audit:read',
    isEmpty: (d) => d.items.length === 0,
    onBackgroundError: toastBackgroundError,
  })

  const anyBusy =
    stats.refreshing ||
    traffic.refreshing ||
    ads.refreshing ||
    activity.refreshing ||
    stats.status === 'loading' ||
    traffic.status === 'loading' ||
    ads.status === 'loading' ||
    activity.status === 'loading'

  return (
    <>
      <div className="page__header">
        <div>
          <h1>Overview</h1>
          <p>
            {isMockMode
              ? 'Sample data — not production. Counts and charts come from the local mock adapter.'
              : 'Live store overview.'}
          </p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <div role="group" aria-label="Date range" style={{ display: 'flex', gap: 8 }}>
            {(Object.keys(RANGE_LABELS) as DashboardRange[]).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={range === r ? 'primary' : 'outline'}
                aria-pressed={range === r}
                onClick={() => setRange(r)}
              >
                {RANGE_LABELS[r]}
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCw size={15} aria-hidden="true" />}
            loading={anyBusy}
            onClick={() => setRefreshSignal((s) => s + 1)}
          >
            Refresh
          </Button>
        </div>
      </div>

      <StatCards section={stats} />
      <div className="grid-2">
        <TrafficSection section={traffic} range={range} />
        <AdStatsSection section={ads} />
      </div>
      <div className="grid-2">
        <RecentActivity section={activity} />
        <QuickLinks />
      </div>
    </>
  )
}
