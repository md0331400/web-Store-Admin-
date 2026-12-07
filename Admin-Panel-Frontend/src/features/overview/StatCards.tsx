// Stat cards (G1 counts + two derived values).
//
// Spec note: G1 returns counts only — it carries NEITHER an average rating
// NOR an open-report count. Both are derived from documented ops instead:
//   - average rating: weighted by review count over the per-app rating
//     aggregates G2a returns (only Kotha Bolbo is rated in the mock data).
//   - open reports: G5a listReports({ status: 'open', limit: 1 }) meta.total.
// Those two calls are best-effort: if one fails its card shows "—" instead
// of failing the whole stats section.

import { Download, Eye, Flag, LayoutGrid, Star, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import type { AppAdmin, DashboardData } from '../../api/types'
import { formatNumber, formatRating } from '../../lib/format'
import { StatCard } from '../../components/ui/Card'
import { SectionCard } from './SectionCard'
import type { SectionState } from './useSection'

export interface StatsData {
  dashboard: DashboardData
  averageRating: number | null
  ratedReviews: number
  /** Null when the G5a call failed — the card shows "—" then. */
  openReports: number | null
}

/** Weighted average rating over apps that have at least one review. */
export function computeAverageRating(apps: AppAdmin[]): { average: number | null; reviews: number } {
  let weighted = 0
  let reviews = 0
  for (const app of apps) {
    const average = app.rating.average
    const count = app.rating.count
    if (average !== null && average !== undefined && count > 0) {
      weighted += average * count
      reviews += count
    }
  }
  return { average: reviews > 0 ? weighted / reviews : null, reviews }
}

export async function loadStats(): Promise<StatsData> {
  const dashboard = await api.getDashboard()
  const [appsResult, reportsResult] = await Promise.allSettled([
    api.listApps({ limit: 200 }),
    api.listReports({ status: 'open', limit: 1 }),
  ])
  const { average, reviews } =
    appsResult.status === 'fulfilled'
      ? computeAverageRating(appsResult.value.items)
      : { average: null, reviews: 0 }
  const openReports =
    reportsResult.status === 'fulfilled'
      ? (reportsResult.value.meta.total ?? reportsResult.value.items.length)
      : null
  return { dashboard, averageRating: average, ratedReviews: reviews, openReports }
}

export function StatCards({ section }: { section: SectionState<StatsData> }) {
  const data = section.data
  return (
    <SectionCard
      bare
      section={section}
      emptyTitle="No store data yet"
      emptyDescription="There are no apps or users in the store yet. Add your first app to get started."
      emptyAction={
        <Link className="btn btn--primary btn--sm" to="/apps/new">
          Add your first app
        </Link>
      }
    >
      {data && (
        <div className="stat-grid">
          <StatCard
            label="Total apps"
            value={formatNumber(data.dashboard.counts.apps)}
            sub={`${formatNumber(data.dashboard.counts.publishedApps)} published`}
            icon={<LayoutGrid size={18} aria-hidden="true" />}
          />
          <StatCard
            label="Total users"
            value={formatNumber(data.dashboard.counts.users)}
            sub={`${formatNumber(data.dashboard.counts.blockedUsers)} blocked`}
            icon={<Users size={18} aria-hidden="true" />}
          />
          <StatCard
            label="Total downloads"
            value={formatNumber(data.dashboard.counts.downloads)}
            sub={`Today: ${formatNumber(data.dashboard.today.downloads)}`}
            icon={<Download size={18} aria-hidden="true" />}
          />
          <StatCard
            label="Average rating"
            value={
              data.averageRating !== null
                ? formatRating(data.averageRating, data.ratedReviews)
                : '—'
            }
            sub={
              data.ratedReviews > 0
                ? `${formatNumber(data.ratedReviews)} reviews`
                : 'No reviews yet'
            }
            icon={<Star size={18} aria-hidden="true" />}
          />
          <StatCard
            label="Open reports"
            value={data.openReports !== null ? formatNumber(data.openReports) : '—'}
            sub={`${formatNumber(data.dashboard.counts.reports)} total reports`}
            icon={<Flag size={18} aria-hidden="true" />}
            tone={data.openReports !== null && data.openReports > 0 ? 'accent' : 'default'}
          />
          <StatCard
            label="Total visitors"
            value={formatNumber(data.dashboard.counts.visitors)}
            sub={`Today: ${formatNumber(data.dashboard.today.visits)} visits`}
            icon={<Eye size={18} aria-hidden="true" />}
          />
        </div>
      )}
    </SectionCard>
  )
}
