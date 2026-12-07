// Mock analytics + dashboard aggregates.
// The 30-day series is generated deterministically (seeded, not Math.random)
// so tests and screenshots are stable. Totals are sample data — the UI
// labels them as mock, never as production statistics.

import type { DashboardData, TrafficData } from '../../api/types'

/** Deterministic pseudo-random value in [0, 1) for a day index. */
function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export interface DayPoint {
  day: string
  visits: number
  downloads: number
  signups: number
}

export const mockDailySeries: DayPoint[] = (() => {
  const out: DayPoint[] = []
  const start = new Date('2026-11-08T00:00:00Z').getTime()
  for (let i = 0; i < 30; i++) {
    const d = new Date(start + i * 86_400_000)
    const weekend = d.getDay() === 5 || d.getDay() === 6
    out.push({
      day: d.toISOString().slice(0, 10),
      visits: Math.round(4 + seeded(i) * 14 + (weekend ? 6 : 0)),
      downloads: Math.round(2 + seeded(i + 40) * 9 + (weekend ? 3 : 0)),
      signups: Math.round(seeded(i + 80) * 3),
    })
  }
  return out
})()

export const mockDashboard: DashboardData = {
  counts: {
    users: 18,
    apps: 11,
    publishedApps: 11,
    blockedUsers: 1,
    reports: 6,
    visitors: 6,
    downloads: 396,
    reviews: 7,
  },
  ads: {
    total: 581,
    perAd: {
      '-P-ZRff4ogYfBgJWRXYp': 258,
      '-P-ZRffEP9Ie8Dp-6jTr': 287,
      default_social_bar: 36,
    },
    perSlot: {
      apps_top: 7,
      detail_bottom: 117,
      floating: 336,
      games_top: 2,
      home_bottom: 107,
      home_mid: 6,
      home_top: 6,
    },
    daily: {
      '2026-12-01': 12,
      '2026-12-02': 9,
      '2026-12-03': 15,
      '2026-12-04': 11,
      '2026-12-05': 5,
      '2026-12-06': 4,
      '2026-12-07': 3,
    },
    maxPerSlot: 2,
  },
  today: { day: '2026-12-07', visits: 1, signups: 0, downloads: 0 },
  traffic: { range: '30d', label: 'Last 30 days', attributed: 41, legacy: 118, inRangeCount: 159 },
}

export const mockTraffic: TrafficData = {
  range: '30d',
  label: 'Last 30 days',
  from: '2026-11-08',
  to: '2026-12-07',
  signups: {
    inRangeCount: 18,
    attributed: 7,
    legacy: 11,
    bySource: { Direct: 12, Facebook: 3, Instagram: 2, GitHub: 1 },
    byType: { app: 11, game: 7 },
    byCampaign: {},
    byAnswer: {},
  },
  visits: {
    total: 243,
    bySource: { Direct: 198, Facebook: 21, Instagram: 17, GitHub: 7 },
    byLanding: { '~': 121, '~app~kotha-bolbo': 34, '~game~samva-online-tic-tac-toe': 38, '~app~ami-ai': 22, '~apps': 15, '~app~kitsune-mask': 13 },
    downloads: 396,
    downloadsBySource: { Direct: 310, Facebook: 44, Instagram: 31, GitHub: 11 },
  },
  conversion: [
    { source: 'Direct', visits: 198, signups: 12, rate: 6.1 },
    { source: 'Facebook', visits: 21, signups: 3, rate: 14.3 },
    { source: 'Instagram', visits: 17, signups: 2, rate: 11.8 },
    { source: 'GitHub', visits: 7, signups: 1, rate: 14.3 },
  ],
}
