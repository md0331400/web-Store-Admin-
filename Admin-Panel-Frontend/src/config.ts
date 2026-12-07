// Central configuration. All values here are public config, never secrets.
// The API base URL and mode come from Vite env vars (see .env.example).
// There is NO localStorage / window override for the API base — the customer
// site's override was a known flaw (audit F-2) and is not repeated here.

export type ApiMode = 'mock' | 'live'

function readMode(value: string | undefined): ApiMode {
  return value === 'live' ? 'live' : 'mock'
}

export const config = {
  /** Public API base URL (default: production backend). */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'https://apiamisayem.vercel.app',
  /** `mock` (default) or `live`. Mock mode never calls the backend. */
  apiMode: readMode(import.meta.env.VITE_API_MODE as string | undefined),
  /** Session token key in sessionStorage (never localStorage). */
  sessionStorageKey: 'sw-admin-session',
  /** Challenge token key in sessionStorage (cleared after F2). */
  challengeStorageKey: 'sw-admin-challenge',
  /** Admin session TTL from the contract (F2 expiresIn). */
  sessionTtlSeconds: 3600,
  /** F1 challenge TTL (F1 expiresIn). */
  challengeTtlSeconds: 300,
  /** Warn when this many seconds of session remain. */
  sessionWarnSeconds: 600,
  /** Request timeout (contract §7): backend data endpoints take ~13–16 s. */
  requestTimeoutMs: 30000,
  /** Dashboard auto-refresh interval while visible (contract §5). */
  dashboardRefreshMs: 60000,
} as const

/** Default admin capabilities (contract §4, audit M-9). */
export const DEFAULT_CAPABILITIES = [
  'apps:*',
  'users:*',
  'ads:*',
  'settings:*',
  'reports:*',
  'analytics:read',
  'audit:read',
  'export:read',
] as const

/** Capabilities NOT in the default set — UI must gate on these. */
export const GATED_CAPABILITIES = {
  analyticsWrite: 'analytics:write',
  auditWrite: 'audit:write',
  analyticsReadUnmasked: 'analytics:read-unmasked',
} as const

/** Ad placement slots (contract §3.7 G6b / A6). */
export const AD_SLOTS = [
  'home_top',
  'home_mid',
  'home_bottom',
  'games_top',
  'apps_top',
  'detail_bottom',
  'floating',
] as const

export type AdSlot = (typeof AD_SLOTS)[number]

/** App categories used by the storefront (from the verified backup). */
export const APP_CATEGORIES = ['Tools', 'Games', 'Social', 'Entertainment'] as const

/** App types (contract A1). */
export const APP_TYPES = ['app', 'game'] as const

/** Report statuses (contract G5b). */
export const REPORT_STATUSES = ['open', 'resolved', 'spam'] as const

/** Report types. */
export const REPORT_TYPES = ['auto_review', 'report', 'feedback'] as const
