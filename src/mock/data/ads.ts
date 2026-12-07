// Mock ads — the 2 social-bar ads from the verified backup.
// The stored `code` is a public ad-network script URL (effectivecpmnetwork).
// The panel shows it as escaped text in a code block only — it never
// injects ad code into the panel DOM (contract §4, plan §4.6).

import type { AdAdmin } from '../../api/types'

const AD_SCRIPT =
  '<script src="https://pl30953956.effectivecpmnetwork.com/6b/e0/7d/6be07d26bb1585e42fa3eafbebc5a187.js"></script>'

export const mockAds: AdAdmin[] = [
  {
    key: '-P-ZRff4ogYfBgJWRXYp',
    name: 'Social Bar (effectivecpmnetwork)',
    code: AD_SCRIPT,
    placements: ['home_bottom', 'games_top', 'apps_top', 'detail_bottom'],
    enabled: true,
    createdAt: 1787317894642,
    updatedAt: 1787321723658,
  },
  {
    key: '-P-ZRffEP9Ie8Dp-6jTr',
    name: 'Social Bar (effectivecpmnetwork)',
    code: AD_SCRIPT,
    placements: ['floating'],
    enabled: true,
    createdAt: 1787317894651,
    updatedAt: 1787317894651,
  },
]

/** Mock ad stats (G6g shape) — consistent with the backup's adStats node. */
export const mockAdStats = {
  total: 581,
  leaders: [
    { adKey: '-P-ZRffEP9Ie8Dp-6jTr', name: 'Social Bar (effectivecpmnetwork)', impressions: 287 },
    { adKey: '-P-ZRff4ogYfBgJWRXYp', name: 'Social Bar (effectivecpmnetwork)', impressions: 258 },
    { adKey: 'default_social_bar', name: 'Default social bar', impressions: 36 },
  ],
  perSlot: [
    { slot: 'floating', impressions: 336 },
    { slot: 'detail_bottom', impressions: 117 },
    { slot: 'home_bottom', impressions: 107 },
    { slot: 'apps_top', impressions: 7 },
    { slot: 'home_top', impressions: 6 },
    { slot: 'home_mid', impressions: 6 },
    { slot: 'games_top', impressions: 2 },
  ],
  daily: [
    { day: '2026-12-01', impressions: 12 },
    { day: '2026-12-02', impressions: 9 },
    { day: '2026-12-03', impressions: 15 },
    { day: '2026-12-04', impressions: 11 },
    { day: '2026-12-05', impressions: 5 },
    { day: '2026-12-06', impressions: 4 },
    { day: '2026-12-07', impressions: 3 },
  ],
  range: '7d',
}
