// Mock visitors — fictional masked records.
// The backend returns visitors MASKED by default; unmasked reads need the
// `analytics:read-unmasked` capability (not in the default set), so the
// adapter masks these values for list responses and only unmasks in detail
// when the caller has the capability. The `visitors` node is legacy/frozen
// (audit R-13) — no new records are written by the current backend.

import type { VisitorAdmin, VisitorDetail } from '../../api/types'

const DAY = 86_400_000
const now = new Date('2026-12-07T10:00:00Z').getTime()

export const mockVisitors: VisitorDetail[] = [
  {
    key: '-Ov1aB2cD3eF4gH5iJ6k',
    name: 'Arif Hossain',
    email: 'arif.hossain@example.com',
    phone: '+8801612345678',
    gender: 'Male',
    device: 'Samsung Galaxy A54',
    browser: 'Chrome Mobile 131',
    ip: '103.86.**.**',
    lastVisit: now - 2 * 3_600_000,
    visits: 12,
    battery: '82%',
    screen: '1080 × 2400',
    deviceToken: 'fcm_9f2c…a41d',
    visitHistory: [
      { date: now - 2 * 3_600_000, landing: '/app/kotha-bolbo', source: 'Direct' },
      { date: now - 1 * DAY, landing: '/', source: 'Facebook' },
      { date: now - 3 * DAY, landing: '/apps', source: 'Direct' },
    ],
  },
  {
    key: '-Ov2bC3dE4fG5hI6jK7l',
    name: 'Nusrat Jahan',
    email: 'nusrat.jahan@example.com',
    phone: '+8801711122233',
    gender: 'Female',
    device: 'Xiaomi Redmi Note 13',
    browser: 'Chrome Mobile 131',
    ip: '103.92.**.**',
    lastVisit: now - 5 * 3_600_000,
    visits: 8,
    battery: '64%',
    screen: '1080 × 2400',
    deviceToken: 'fcm_41bd…77e2',
    visitHistory: [
      { date: now - 5 * 3_600_000, landing: '/', source: 'Instagram' },
      { date: now - 2 * DAY, landing: '/app/ami-ai', source: 'Direct' },
    ],
  },
  {
    key: '-Ov3cD4eF5gH6iJ7kL8m',
    name: 'Tanvir Ahmed',
    email: 'tanvir.ahmed@example.com',
    phone: '+8801512345678',
    gender: 'Male',
    device: 'Google Pixel 8',
    browser: 'Chrome Mobile 130',
    ip: '103.147.**.**',
    lastVisit: now - 1 * DAY,
    visits: 21,
    battery: '91%',
    screen: '1080 × 2400',
    deviceToken: 'fcm_77e2…09bc',
    visitHistory: [
      { date: now - 1 * DAY, landing: '/game/samva-online-tic-tac-toe', source: 'Direct' },
      { date: now - 4 * DAY, landing: '/', source: 'Direct' },
      { date: now - 6 * DAY, landing: '/app/kotha-bolbo', source: 'Direct' },
    ],
  },
  {
    key: '-Ov4dE5fG6hI7jK8lM9n',
    name: 'Sadia Afrin',
    email: 'sadia.afrin@example.com',
    phone: '+8801311122233',
    gender: 'Female',
    device: 'Oppo Reno 11',
    browser: 'Chrome Mobile 131',
    ip: '103.99.**.**',
    lastVisit: now - 2 * DAY,
    visits: 5,
    battery: '45%',
    screen: '1080 × 2412',
    deviceToken: 'fcm_09bc…d3f4',
    visitHistory: [{ date: now - 2 * DAY, landing: '/app/cloudkeep-notebook', source: 'Facebook' }],
  },
  {
    key: '-Ov5eF6gH7iJ8kL9mN0o',
    name: 'Rakib Hasan',
    email: 'rakib.hasan@example.com',
    phone: '+8801312345678',
    gender: 'Male',
    device: 'Realme 11 Pro',
    browser: 'Firefox Mobile 133',
    ip: '103.78.**.**',
    lastVisit: now - 3 * DAY,
    visits: 3,
    battery: '71%',
    screen: '1080 × 2400',
    deviceToken: 'fcm_d3f4…5a6b',
    visitHistory: [{ date: now - 3 * DAY, landing: '/', source: 'Direct' }],
  },
  {
    key: '-Ov6fG7hI8jK9lM0nO1p',
    name: 'Tamanna Akter',
    email: 'tamanna.akter@example.com',
    phone: '+8801811122233',
    gender: 'Female',
    device: 'Samsung Galaxy S23',
    browser: 'Chrome Mobile 131',
    ip: '103.85.**.**',
    lastVisit: now - 4 * DAY,
    visits: 9,
    battery: '58%',
    screen: '1080 × 2340',
    deviceToken: 'fcm_5a6b…c8d9',
    visitHistory: [
      { date: now - 4 * DAY, landing: '/app/qr-sscanner', source: 'Instagram' },
      { date: now - 5 * DAY, landing: '/', source: 'Direct' },
    ],
  },
]

export function toMaskedVisitor(v: VisitorDetail): VisitorAdmin {
  return {
    key: v.key,
    name: v.name ? `${v.name.split(' ')[0][0]}***` : undefined,
    email: v.email ? `${v.email[0]}***@${v.email.split('@')[1]}` : undefined,
    phone: v.phone ? `${v.phone.slice(0, 2)}*********${v.phone.slice(-3)}` : undefined,
    gender: v.gender,
    device: v.device,
    browser: v.browser,
    ip: v.ip,
    lastVisit: v.lastVisit,
    visits: v.visits,
    unmasked: false,
  }
}
