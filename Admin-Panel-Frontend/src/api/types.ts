// Typed request/response shapes for the admin API (F1–F7, G1–G12).
// Source: API-CONTRACT.md §2–3 — the backend's closed schemas.
// Send exactly the documented fields; any extra field is a 422.
// No invented endpoints or fields anywhere in this file.

// ---------------------------------------------------------------- envelope

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    requestId?: string
    details?: Record<string, unknown>
  }
}

export interface PageMeta {
  count: number
  total?: number
  limit: number
  nextCursor: string | null
  masked?: boolean
  unmasked?: boolean
}

export interface Paged<T> {
  items: T[]
  meta: PageMeta
}

// ---------------------------------------------------------------- shared

export interface RatingAggregate {
  average: number | null
  count: number
}

/** 19 writable app fields (contract §3.7 G2b). */
export interface AppWriteBody {
  name: string
  icon?: string
  imageUrl?: string
  category: string
  description: string
  link: string
  downloadType?: 'direct' | null
  published: boolean
  featured: boolean
  developerName?: string
  fileSize?: string
  minAndroid?: string
  changelog?: string
  versionName?: string
  versionCode?: number
  packageName?: string
  screenshot1?: string
  screenshot2?: string
  screenshot3?: string
  screenshot4?: string
  screenshot5?: string
}

export interface AppAdmin extends AppWriteBody {
  key: string
  slug: string
  type: 'app' | 'game'
  downloads: number
  rating: RatingAggregate
  reviews?: ReviewAdmin[]
  createdAt: number
  updatedAt: number
  /** Download URL after the GitHub host allowlist (may be absent). */
  downloadUrl?: string
  downloadAllowed?: boolean
  downloadBlockReason?: string
}

export interface AppListParams {
  q?: string
  published?: 'true' | 'false' | 'any'
  type?: 'app' | 'game'
  sort?: 'newest' | 'oldest' | 'downloads' | 'name' | 'rating'
  limit?: number
  cursor?: string
}

export interface PublishResult {
  changed: boolean
  published?: boolean
  featured?: boolean
}

// ---------------------------------------------------------------- users

export interface UserAdmin {
  key: string
  name: string
  /** Masked by default in list responses (meta.masked: true). */
  email?: string
  number?: string
  gender?: string
  status: string
  blocked: boolean
  createdAt: number
  updatedAt?: number
  uid?: string
  authProvider?: string
  signupSource?: string
  signupCampaign?: string
  /** Stats surfaced by the backend where available. */
  reviewCount?: number
  reportCount?: number
}

export interface UserAdminDetail extends UserAdmin {
  /** Unmasked detail (G3b) — every call is audit-logged by the backend. */
  email: string
  number?: string
  reviews?: ReviewAdmin[]
  reports?: ReportAdmin[]
}

export interface UserListParams {
  q?: string
  source?: string
  campaign?: string
  blocked?: 'true' | 'false'
  from?: string
  to?: string
  limit?: number
  cursor?: string
}

export interface CreateUserBody {
  name: string
  email?: string
  number?: string
  blocked?: boolean
}

export interface CreateUserResult {
  key: string
  uid: string
  resetPath: string
}

export interface DeleteUserResult {
  deleted: boolean
  key: string
  authDeleted: boolean
  deleteAuthUserRequested: boolean
}

export interface PasswordResetResult {
  accepted: boolean
  emailDeliveredBy: 'firebase-server' | 'firebase' | 'firebase-client'
  linkGenerated: boolean
  emailSent: boolean
}

// ---------------------------------------------------------------- reviews / reports

export interface ReviewAdmin {
  reviewId: string
  appKey: string
  appName?: string
  rating: number
  comment: string
  userId?: string
  userName?: string
  date: number
  source?: string
}

export interface ReviewListParams {
  appKey?: string
  rating?: string
  from?: string
  to?: string
  limit?: number
  cursor?: string
}

export interface ReportAdmin {
  key: string
  type: string
  status: 'open' | 'resolved' | 'spam'
  subject: string
  message: string
  appKey?: string
  appName?: string
  username?: string
  email?: string
  userId?: string
  timestamp: number
  source?: string
}

export interface ReportListParams {
  type?: string
  status?: 'open' | 'resolved' | 'spam'
  from?: string
  to?: string
  limit?: number
  cursor?: string
}

// ---------------------------------------------------------------- ads

export interface AdAdmin {
  key: string
  name: string
  /** Raw stored code (admin-only). Shown as escaped text, never executed. */
  code: string
  placements: string[]
  enabled: boolean
  createdAt: number
  updatedAt: number
}

export interface CreateAdBody {
  name: string
  code: string
  placements: string[]
  enabled?: boolean
}

export interface AdListParams {
  limit?: number
  cursor?: string
}

export interface AdStats {
  total: number
  leaders: { adKey: string; name: string; impressions: number }[]
  perSlot: { slot: string; impressions: number }[]
  daily: { day: string; impressions: number }[]
  range?: string
}

// ---------------------------------------------------------------- visitors

export interface VisitorAdmin {
  key: string
  name?: string
  email?: string
  phone?: string
  gender?: string
  device?: string
  browser?: string
  ip?: string
  lastVisit?: number
  visits?: number
  /** True when the record was returned unmasked (capability-gated). */
  unmasked?: boolean
}

export interface VisitorDetail extends VisitorAdmin {
  visitHistory?: { date: number; landing?: string; source?: string }[]
  battery?: string
  screen?: string
  deviceToken?: string
}

export interface VisitorListParams {
  from?: string
  to?: string
  unmasked?: boolean
  limit?: number
  cursor?: string
}

// ---------------------------------------------------------------- audit / analytics / dashboard

export interface AuditEntry {
  key: string
  source: 'auditLog' | 'adminActivity'
  ts: number
  action: string
  actor?: { type?: string; adminKey?: string; uid?: string }
  result?: string
  code?: string
  target?: { path?: string }
  requestId?: string
  meta?: Record<string, unknown>
}

export interface AuditListParams {
  from?: string
  to?: string
  actor?: string
  action?: string
  limit?: number
  cursor?: string
}

export interface DashboardData {
  counts: {
    users: number
    apps: number
    publishedApps: number
    blockedUsers: number
    reports: number
    visitors: number
    downloads: number
    reviews: number
  }
  ads: {
    total: number
    perAd: Record<string, number>
    perSlot: Record<string, number>
    daily: Record<string, number>
    maxPerSlot: number
  }
  today: { day: string; visits: number; signups: number; downloads: number }
  traffic: {
    range: string
    label: string
    attributed: number
    legacy: number
    inRangeCount: number
  }
}

export interface TrafficData {
  range: string
  label: string
  from?: string
  to?: string
  signups: {
    inRangeCount: number
    attributed: number
    legacy: number
    bySource: Record<string, number>
    byType: Record<string, number>
    byCampaign: Record<string, number>
    byAnswer: Record<string, number>
  }
  visits: {
    total: number
    bySource: Record<string, number>
    byLanding: Record<string, number>
    downloads: number
    downloadsBySource: Record<string, number>
  }
  conversion: { source: string; visits: number; signups: number; rate: number }[]
}

// ---------------------------------------------------------------- settings / export

export interface SettingsAdmin {
  websiteName?: string
  logoUrl?: string
  adsInitialized: boolean
  adsMaxPerSlot: number
  apkDownloadLink?: string
}

export interface ExportPayload {
  exportedAt: string
  schemaVersion: number
  unmasked: boolean
  excludedNodes: string[]
  nodes: Record<string, unknown>
}

// ---------------------------------------------------------------- auth

export interface LoginChallenge {
  challengeToken: string
  expiresIn: number
  totpRequired: boolean
  totpEnrolled: boolean
  legacyCredentialUsed?: boolean
}

export interface SessionResult {
  tokenType: 'admin-session'
  sessionToken: string
  expiresIn: number
  adminKey: string
  capabilities: string[]
  reEnrollmentRequired?: boolean
  totpActivated?: boolean
  /** Shown ONCE, only on bootstrap activation. */
  recoveryCodes?: string[]
}

export interface SessionInfo {
  adminKey: string
  email: string
  username: string
  uid: string | null
  tokenType: 'admin-session'
  capabilities: string[]
  totp: { enrolled: boolean; status: 'active' | 'pending' | 'none'; lastVerifiedAt: number | null }
  issuedAt: number
  sessionExpiresAt: number
}

export interface EnrollResult {
  secret: string
  otpauthUrl: string
  qrSvg: string
}

export interface ConfirmTotpResult {
  recoveryCodes: string[]
}

export interface CredentialsResult {
  usernameChanged: boolean
  passwordChanged: boolean
  sessionsRevoked: boolean
  envVerifierRevoked: boolean
  envUpdateRequired: boolean
  envVariableName: string | null
}

export interface UpdateCredentialsBody {
  username?: string
  currentPassword?: string
  newPassword?: string
  code?: string
  /** Submitting email is a documented 501 (contract G12) — the UI never sends it. */
  email?: string
}
