// Mock adapter — implements the exact same AdminApi interface as the live
// client, against in-memory copies of the mock datasets.
// - Simulated latency (default 400 ms) so skeletons actually render.
// - Mirrors the backend's DOCUMENTED defects (plan §6): G2a `published` and
//   G3a `blocked` filters are dead (M-2) — the UI filters client-side and
//   labels it; G4a/G6a pagination is broken (M-3) — nextCursor is always
//   null and the list caps at 200.
// - Enforces capability gating like the backend: visitor deletes and
//   unmasked reads need capabilities the default admin does NOT have
//   (analytics:write / analytics:read-unmasked) → 403 missing-capability.
// - Auth is a real local flow: identifier + password 'admin123', TOTP code
//   any 6 digits except 000000, 5 attempts burn the challenge.
// - Nothing here ever touches the network, Firebase, or production data.

import { DEFAULT_CAPABILITIES, config } from '../config'
import { ApiError } from '../lib/errors'
import type { AdminApi } from '../api/admin'
import type {
  AdAdmin,
  AdListParams,
  AdStats,
  AppAdmin,
  AppListParams,
  AppWriteBody,
  AuditEntry,
  AuditListParams,
  ConfirmTotpResult,
  CreateAdBody,
  CreateUserBody,
  CreateUserResult,
  CredentialsResult,
  DashboardData,
  DeleteUserResult,
  EnrollResult,
  ExportPayload,
  LoginChallenge,
  Paged,
  PageMeta,
  PasswordResetResult,
  PublishResult,
  ReportAdmin,
  ReportListParams,
  ReviewAdmin,
  ReviewListParams,
  SessionInfo,
  SessionResult,
  SettingsAdmin,
  TrafficData,
  UpdateCredentialsBody,
  UserAdmin,
  UserAdminDetail,
  UserListParams,
  VisitorAdmin,
  VisitorDetail,
  VisitorListParams,
} from '../api/types'
import { mockAdStats, mockAds } from './data/ads'
import { mockDailySeries, mockDashboard, mockTraffic } from './data/analytics'
import { mockApps } from './data/apps'
import { mockAudit } from './data/audit'
import { mockReports } from './data/reports'
import { mockReviews } from './data/reviews'
import { mockSettings } from './data/settings'
import { mockUsers } from './data/users'
import { mockVisitors, toMaskedVisitor } from './data/visitors'

export const MOCK_ADMIN = {
  adminKey: 'admin1',
  email: 'md0331400@gmail.com',
  username: '@sayem0866',
  uid: 'mock-admin-uid-1',
  /** The mock password (documented in docs/mock-mode.md — local only). */
  password: 'admin123',
} as const

export const MOCK_RECOVERY_CODES = [
  'MOCK-RC01-AAAA',
  'MOCK-RC02-BBBB',
  'MOCK-RC03-CCCC',
  'MOCK-RC04-DDDD',
  'MOCK-RC05-EEEE',
  'MOCK-RC06-FFFF',
  'MOCK-RC07-GGGG',
  'MOCK-RC08-HHHH',
  'MOCK-RC09-IIII',
  'MOCK-RC10-JJJJ',
]

const PUSH_ALPHABET = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'

function newPushKey(): string {
  let key = '-'
  for (let i = 0; i < 20; i++) {
    key += PUSH_ALPHABET[Math.floor(Math.random() * PUSH_ALPHABET.length)]
  }
  return key
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function pageMeta(items: unknown[], total: number, limit: number, nextCursor: string | null, extra?: Partial<PageMeta>): PageMeta {
  return { count: items.length, total, limit, nextCursor, ...extra }
}

/** Offset cursor: "c12" → 12. Opaque enough for the UI; never a real key. */
function cursorToOffset(cursor: string | undefined): number {
  if (!cursor) return 0
  const n = Number(cursor.replace(/^c/, ''))
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
}

function paginate<T>(items: T[], limit: number, cursor?: string): { page: T[]; nextCursor: string | null } {
  const offset = cursorToOffset(cursor)
  const page = items.slice(offset, offset + limit)
  const next = offset + page.length < items.length ? `c${offset + page.length}` : null
  return { page, nextCursor: next }
}

interface MockSession {
  token: string
  adminKey: string
  capabilities: string[]
  issuedAt: number
  expiresAt: number
  totpStatus: 'active' | 'pending' | 'none'
}

interface MockChallenge {
  token: string
  adminKey: string
  identifier: string
  createdAt: number
  attempts: number
  burned: boolean
}

export interface MockControls {
  /** Simulate the "no admin enrolled" state (F1 → 403 totp-enrollment-required). */
  setTotpEnrolled(value: boolean): void
  /** Latency per call in ms (default 400). Set 0 in tests. */
  setLatency(ms: number): void
  /** Make the NEXT call fail with this HTTP status (dev-only error testing). */
  failNext(status: number, code?: string): void
  /** Restore all seed data and clear sessions/challenges. */
  reset(): void
}

export class MockAdminApi implements AdminApi {
  private apps: AppAdmin[] = []
  private users: UserAdmin[] = []
  private reviews: ReviewAdmin[] = []
  private reports: ReportAdmin[] = []
  private ads: AdAdmin[] = []
  private visitors: VisitorDetail[] = []
  private audit: AuditEntry[] = []
  private settings: SettingsAdmin = clone(mockSettings)
  private sessions = new Map<string, MockSession>()
  private challenges = new Map<string, MockChallenge>()
  private failedLogins = 0
  private totpEnrolled = true
  private latencyMs = 400
  private failNextStatus: { status: number; code?: string } | null = null

  readonly controls: MockControls = {
    setTotpEnrolled: (value) => {
      this.totpEnrolled = value
    },
    setLatency: (ms) => {
      this.latencyMs = ms
    },
    failNext: (status, code) => {
      this.failNextStatus = { status, code }
    },
    reset: () => this.reset(),
  }

  constructor() {
    this.reset()
  }

  reset(): void {
    this.apps = clone(mockApps)
    this.users = clone(mockUsers)
    this.reviews = clone(mockReviews)
    this.reports = clone(mockReports)
    this.ads = clone(mockAds)
    this.visitors = clone(mockVisitors)
    this.audit = clone(mockAudit)
    this.settings = clone(mockSettings)
    this.sessions.clear()
    this.challenges.clear()
    this.failedLogins = 0
    this.totpEnrolled = true
    this.failNextStatus = null
  }

  // ------------------------------------------------------------ internals

  private async delay(): Promise<void> {
    if (this.failNextStatus) {
      const f = this.failNextStatus
      this.failNextStatus = null
      throw new ApiError(f.status, f.code ?? 'mock-error', 'Simulated mock error.')
    }
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs))
    }
  }

  private storedToken(): string | null {
    try {
      return sessionStorage.getItem(config.sessionStorageKey)
    } catch {
      return null
    }
  }

  private requireSession(): MockSession {
    const token = this.storedToken()
    const session = token ? this.sessions.get(token) : undefined
    if (!session || session.expiresAt <= Date.now()) {
      if (token) this.sessions.delete(token)
      throw new ApiError(401, 'invalid-credentials', 'Your session expired. Sign in again.')
    }
    return session
  }

  private hasCapability(session: MockSession, capability: string): boolean {
    return (
      session.capabilities.includes(capability) ||
      session.capabilities.includes(`${capability.split(':')[0]}:*`)
    )
  }

  private requireCapability(session: MockSession, capability: string): void {
    if (!this.hasCapability(session, capability)) {
      throw new ApiError(403, 'missing-capability', `This action needs the ${capability} capability.`, {
        details: { capability },
      })
    }
  }

  private auditLog(action: string, result = 'ok', meta?: Record<string, unknown>): void {
    this.audit.unshift({
      key: newPushKey(),
      source: 'auditLog',
      ts: Date.now(),
      action,
      actor: { type: 'admin', adminKey: MOCK_ADMIN.adminKey },
      result,
      meta,
    })
  }

  // ------------------------------------------------------------ auth (F1–F7)

  async login(identifier: string, password: string): Promise<LoginChallenge> {
    await this.delay()
    if (this.failedLogins >= 10) {
      throw new ApiError(429, 'rate-limit', 'Too many failed login attempts. Wait 15 minutes.', {
        retryAfterSeconds: 900,
      })
    }
    const id = identifier.trim().toLowerCase()
    const known =
      id === MOCK_ADMIN.adminKey || id === MOCK_ADMIN.email || id === MOCK_ADMIN.username.toLowerCase()
    if (!known || password !== MOCK_ADMIN.password) {
      this.failedLogins += 1
      throw new ApiError(401, 'invalid-credentials', 'Invalid credentials. Check the identifier and password.')
    }
    this.failedLogins = 0
    if (!this.totpEnrolled) {
      throw new ApiError(403, 'totp-enrollment-required', 'No admin is enrolled in two-factor authentication yet.')
    }
    const token = `mock-challenge-${newPushKey().slice(1)}`
    this.challenges.set(token, {
      token,
      adminKey: MOCK_ADMIN.adminKey,
      identifier,
      createdAt: Date.now(),
      attempts: 0,
      burned: false,
    })
    return { challengeToken: token, expiresIn: 300, totpRequired: true, totpEnrolled: true }
  }

  async verifyTotp(challengeToken: string, code?: string, recoveryCode?: string): Promise<SessionResult> {
    await this.delay()
    const challenge = this.challenges.get(challengeToken)
    if (!challenge || challenge.burned || Date.now() - challenge.createdAt > 300_000) {
      throw new ApiError(401, 'challenge-expired', 'The login challenge expired. Sign in again.')
    }
    if ((code === undefined) === (recoveryCode === undefined)) {
      throw new ApiError(422, 'validation-failed', 'Provide exactly one of code or recoveryCode.', {
        details: { fields: [{ field: 'code', rule: 'exactly-one-of:code|recoveryCode' }] },
      })
    }
    if (recoveryCode !== undefined) {
      if (!MOCK_RECOVERY_CODES.includes(recoveryCode)) {
        challenge.attempts += 1
        throw new ApiError(401, 'recovery-invalid', 'That recovery code is wrong or already used.')
      }
      const session = this.issueSession(challenge, true)
      return { ...session, reEnrollmentRequired: true }
    }
    if (!/^\d{6}$/.test(code ?? '')) {
      throw new ApiError(422, 'validation-failed', 'Code must be exactly 6 digits.', {
        details: { fields: [{ field: 'code', rule: 'exactly-6-digits' }] },
      })
    }
    challenge.attempts += 1
    if (code === '000000') {
      if (challenge.attempts >= 5) {
        challenge.burned = true
        throw new ApiError(401, 'challenge-consumed', 'Too many wrong codes — the challenge is burned. Sign in again.')
      }
      throw new ApiError(401, 'totp-invalid', 'The code is wrong or expired. Try a fresh code.')
    }
    return this.issueSession(challenge, false)
  }

  private issueSession(challenge: MockChallenge, viaRecovery: boolean): SessionResult {
    this.challenges.delete(challenge.token)
    const token = `mock-session-${newPushKey().slice(1)}`
    const now = Date.now()
    this.sessions.set(token, {
      token,
      adminKey: MOCK_ADMIN.adminKey,
      capabilities: [...DEFAULT_CAPABILITIES],
      issuedAt: now,
      expiresAt: now + 3600_000,
      totpStatus: this.totpEnrolled ? 'active' : 'none',
    })
    return {
      tokenType: 'admin-session',
      sessionToken: token,
      expiresIn: 3600,
      adminKey: MOCK_ADMIN.adminKey,
      capabilities: [...DEFAULT_CAPABILITIES],
      reEnrollmentRequired: viaRecovery ? true : undefined,
    }
  }

  async getSession(): Promise<SessionInfo> {
    await this.delay()
    const session = this.requireSession()
    return {
      adminKey: MOCK_ADMIN.adminKey,
      email: 'm***@gmail.com',
      username: MOCK_ADMIN.username,
      uid: MOCK_ADMIN.uid,
      tokenType: 'admin-session',
      capabilities: session.capabilities,
      totp: { enrolled: this.totpEnrolled, status: session.totpStatus, lastVerifiedAt: null },
      issuedAt: session.issuedAt,
      sessionExpiresAt: session.expiresAt,
    }
  }

  async logout(): Promise<void> {
    await this.delay()
    const token = this.storedToken()
    if (token) this.sessions.delete(token)
  }

  async enrollTotp(code: string): Promise<EnrollResult> {
    await this.delay()
    this.requireSession()
    if (!/^\d{6}$/.test(code)) {
      throw new ApiError(422, 'validation-failed', 'Code must be exactly 6 digits.', {
        details: { fields: [{ field: 'code', rule: 'exactly-6-digits' }] },
      })
    }
    const secret = 'MOCKJBSWY3DPEHPK3PXP'
    return {
      secret,
      otpauthUrl: `otpauth://totp/Sayem%20WebStore:admin1?secret=${secret}&issuer=Sayem%20WebStore`,
      qrSvg: mockQrSvg(secret),
    }
  }

  async confirmTotp(code: string): Promise<ConfirmTotpResult> {
    await this.delay()
    this.requireSession()
    if (!/^\d{6}$/.test(code) || code === '000000') {
      throw new ApiError(401, 'totp-invalid', 'The code is wrong or expired. Try a fresh code.')
    }
    this.auditLog('admin.totp.confirm', 'ok')
    return { recoveryCodes: [...MOCK_RECOVERY_CODES] }
  }

  async regenerateRecovery(code: string): Promise<ConfirmTotpResult> {
    await this.delay()
    this.requireSession()
    if (!/^\d{6}$/.test(code) || code === '000000') {
      throw new ApiError(401, 'totp-invalid', 'The code is wrong or expired. Try a fresh code.')
    }
    this.auditLog('admin.totp.recovery.regenerate', 'ok')
    return { recoveryCodes: [...MOCK_RECOVERY_CODES] }
  }

  // ------------------------------------------------------------ dashboard

  async getDashboard(): Promise<DashboardData> {
    await this.delay()
    this.requireSession()
    const counts = {
      users: this.users.length,
      apps: this.apps.length,
      publishedApps: this.apps.filter((a) => a.published).length,
      blockedUsers: this.users.filter((u) => u.blocked).length,
      reports: this.reports.length,
      visitors: this.visitors.length,
      downloads: this.apps.reduce((s, a) => s + a.downloads, 0),
      reviews: this.reviews.length,
    }
    return { ...clone(mockDashboard), counts }
  }

  async getTraffic(): Promise<TrafficData> {
    await this.delay()
    this.requireSession()
    return clone(mockTraffic)
  }

  async getAdStats(): Promise<AdStats> {
    await this.delay()
    this.requireSession()
    return clone(mockAdStats)
  }

  // ------------------------------------------------------------ apps (G2)

  async listApps(params: AppListParams = {}): Promise<Paged<AppAdmin>> {
    await this.delay()
    this.requireSession()
    const limit = params.limit ?? 20
    let items = [...this.apps]
    if (params.q) {
      const q = params.q.toLowerCase()
      items = items.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.packageName ?? '').toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q),
      )
    }
    if (params.type) items = items.filter((a) => a.type === params.type)
    // NOTE (M-2): the backend's `published` filter is dead code — it is
    // intentionally NOT applied here. The UI filters client-side and labels it.
    const sort = params.sort ?? 'newest'
    items.sort((a, b) => {
      if (sort === 'oldest') return a.createdAt - b.createdAt
      if (sort === 'downloads') return b.downloads - a.downloads
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'rating') return (b.rating.average ?? 0) - (a.rating.average ?? 0)
      return b.createdAt - a.createdAt
    })
    const { page, nextCursor } = paginate(items, limit, params.cursor)
    return { items: clone(page), meta: pageMeta(page, items.length, limit, nextCursor) }
  }

  async getApp(key: string): Promise<AppAdmin> {
    await this.delay()
    this.requireSession()
    const app = this.apps.find((a) => a.key === key)
    if (!app) throw new ApiError(404, 'app-not-found', 'App not found.')
    const copy = clone(app)
    copy.reviews = this.reviews.filter((r) => r.appKey === key)
    return copy
  }

  async createApp(body: AppWriteBody): Promise<AppAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'apps:write')
    const dup = this.apps.find(
      (a) => body.packageName && a.packageName === body.packageName,
    )
    if (dup) {
      throw new ApiError(409, 'duplicate-package', 'An app with this package name already exists.', {
        details: { fields: [{ field: 'packageName', rule: 'duplicate' }] },
      })
    }
    const now = Date.now()
    const app: AppAdmin = {
      ...body,
      key: newPushKey(),
      slug: slugify(body.name),
      type: body.category === 'Games' ? 'game' : 'app',
      downloads: 0,
      rating: { average: null, count: 0 },
      createdAt: now,
      updatedAt: now,
      downloadUrl: body.link,
      downloadAllowed: true,
      downloadType: body.downloadType ?? 'direct',
    }
    this.apps.unshift(app)
    this.auditLog('admin.apps.create', 'ok', { key: app.key, name: app.name })
    return clone(app)
  }

  async updateApp(key: string, patch: Partial<AppWriteBody>): Promise<AppAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'apps:write')
    const app = this.apps.find((a) => a.key === key)
    if (!app) throw new ApiError(404, 'app-not-found', 'App not found.')
    // G2d preserves downloads/reviews/createdAt — patch never touches them.
    const { downloads: _d, ...rest } = patch as Partial<AppWriteBody> & { downloads?: unknown }
    void _d
    Object.assign(app, rest, { updatedAt: Date.now() })
    if (patch.name) app.slug = slugify(patch.name)
    if (patch.category) app.type = patch.category === 'Games' ? 'game' : 'app'
    if (patch.link) app.downloadUrl = patch.link
    this.auditLog('admin.apps.update', 'ok', { key, name: app.name })
    return clone(app)
  }

  async deleteApp(key: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'apps:delete')
    const idx = this.apps.findIndex((a) => a.key === key)
    if (idx === -1) throw new ApiError(404, 'app-not-found', 'App not found.')
    const [removed] = this.apps.splice(idx, 1)
    this.reviews = this.reviews.filter((r) => r.appKey !== key)
    this.auditLog('admin.apps.delete', 'ok', { key, name: removed.name, downloads: removed.downloads })
  }

  private async setAppFlag(
    key: string,
    field: 'published' | 'featured',
    value: boolean,
  ): Promise<PublishResult> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'apps:write')
    const app = this.apps.find((a) => a.key === key)
    if (!app) throw new ApiError(404, 'app-not-found', 'App not found.')
    app[field] = value
    app.updatedAt = Date.now()
    this.auditLog(`admin.apps.${field}.${value ? 'on' : 'off'}`, 'ok', { key })
    return { changed: true, published: app.published, featured: app.featured }
  }

  publishApp(key: string): Promise<PublishResult> {
    return this.setAppFlag(key, 'published', true)
  }

  unpublishApp(key: string): Promise<PublishResult> {
    return this.setAppFlag(key, 'published', false)
  }

  featureApp(key: string): Promise<PublishResult> {
    return this.setAppFlag(key, 'featured', true)
  }

  unfeatureApp(key: string): Promise<PublishResult> {
    return this.setAppFlag(key, 'featured', false)
  }

  // ------------------------------------------------------------ users (G3)

  async listUsers(params: UserListParams = {}): Promise<Paged<UserAdmin>> {
    await this.delay()
    this.requireSession()
    const limit = params.limit ?? 20
    let items = [...this.users]
    if (params.q) {
      const q = params.q.toLowerCase()
      items = items.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.email ?? '').toLowerCase().includes(q) ||
          (u.number ?? '').includes(q),
      )
    }
    if (params.source) items = items.filter((u) => u.signupSource === params.source)
    if (params.campaign) items = items.filter((u) => u.signupCampaign === params.campaign)
    // NOTE (M-2): the backend's `blocked` filter is dead code — not applied.
    if (params.from) items = items.filter((u) => u.createdAt >= Date.parse(params.from as string))
    if (params.to) items = items.filter((u) => u.createdAt <= Date.parse(params.to as string))
    items.sort((a, b) => b.createdAt - a.createdAt)
    const { page, nextCursor } = paginate(items, limit, params.cursor)
    const masked = page.map((u) => ({
      ...u,
      email: u.email ? `${u.email[0]}***@${u.email.split('@')[1]}` : undefined,
      number: u.number ? `${u.number.slice(0, 2)}*********${u.number.slice(-3)}` : undefined,
      name: `${u.name.split(' ')[0][0]}***`,
    }))
    return { items: masked, meta: pageMeta(page, items.length, limit, nextCursor, { masked: true }) }
  }

  async getUser(key: string): Promise<UserAdminDetail> {
    await this.delay()
    this.requireSession()
    const user = this.users.find((u) => u.key === key)
    if (!user) throw new ApiError(404, 'user-not-found', 'User not found.')
    const detail: UserAdminDetail = {
      ...clone(user),
      email: user.email ?? '—',
      reviews: this.reviews.filter((r) => r.userId === user.key || r.userName === user.name),
      reports: this.reports.filter((r) => r.userId === user.key || r.username === user.name),
    }
    this.auditLog('admin.users.detail', 'ok', { key })
    return detail
  }

  async createUser(body: CreateUserBody): Promise<CreateUserResult> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'users:write')
    if (body.email && this.users.some((u) => u.email?.toLowerCase() === body.email?.toLowerCase())) {
      throw new ApiError(409, 'duplicate-email', 'A user with this email already exists.', {
        details: { fields: [{ field: 'email', rule: 'duplicate' }] },
      })
    }
    const key = newPushKey()
    const now = Date.now()
    this.users.unshift({
      key,
      name: body.name,
      email: body.email,
      number: body.number,
      gender: 'Male',
      status: 'active',
      blocked: body.blocked ?? false,
      createdAt: now,
      uid: `uid_${key.slice(1, 9)}`,
      authProvider: 'password',
      signupSource: 'Admin',
      reviewCount: 0,
      reportCount: 0,
    })
    this.auditLog('admin.users.create', 'ok', { key, name: body.name })
    return { key, uid: `uid_${key.slice(1, 9)}`, resetPath: '/v1/auth/password-reset' }
  }

  async updateUser(key: string, patch: { blocked: boolean }): Promise<UserAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'users:write')
    const user = this.users.find((u) => u.key === key)
    if (!user) throw new ApiError(404, 'user-not-found', 'User not found.')
    user.blocked = patch.blocked
    user.status = patch.blocked ? 'blocked' : 'active'
    this.auditLog(patch.blocked ? 'admin.users.block' : 'admin.users.unblock', 'ok', { key })
    return clone(user)
  }

  async deleteUser(key: string, deleteAuthUser: boolean): Promise<DeleteUserResult> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'users:delete')
    const idx = this.users.findIndex((u) => u.key === key)
    if (idx === -1) throw new ApiError(404, 'user-not-found', 'User not found.')
    this.users.splice(idx, 1)
    // G3d orphans the user's reviews/reports (audit M-11) — they stay.
    this.auditLog('admin.users.delete', 'ok', { key, deleteAuthUser })
    return { deleted: true, key, authDeleted: deleteAuthUser, deleteAuthUserRequested: deleteAuthUser }
  }

  async resetUserPassword(key: string): Promise<PasswordResetResult> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'users:write')
    if (!this.users.some((u) => u.key === key)) {
      throw new ApiError(404, 'user-not-found', 'User not found.')
    }
    this.auditLog('admin.users.password-reset', 'ok', { key })
    return { accepted: true, emailDeliveredBy: 'firebase-server', linkGenerated: false, emailSent: true }
  }

  // ------------------------------------------------------------ reviews / reports (G4, G5)

  async listReviews(params: ReviewListParams = {}): Promise<Paged<ReviewAdmin>> {
    await this.delay()
    this.requireSession()
    let items = [...this.reviews]
    if (params.appKey) items = items.filter((r) => r.appKey === params.appKey)
    if (params.rating) items = items.filter((r) => String(r.rating) === String(params.rating))
    if (params.from) items = items.filter((r) => r.date >= Date.parse(params.from as string))
    if (params.to) items = items.filter((r) => r.date <= Date.parse(params.to as string))
    items.sort((a, b) => b.date - a.date)
    // NOTE (M-3): G4a pagination is broken — nextCursor is always null and
    // the list caps at 200. The UI paginates client-side and labels the cap.
    const page = items.slice(0, 200)
    return { items: clone(page), meta: pageMeta(page, items.length, 200, null) }
  }

  async deleteReview(appKey: string, reviewId: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'reports:write')
    const idx = this.reviews.findIndex((r) => r.appKey === appKey && r.reviewId === reviewId)
    if (idx === -1) throw new ApiError(404, 'review-not-found', 'Review not found.')
    this.reviews.splice(idx, 1)
    this.auditLog('admin.reviews.delete', 'ok', { appKey, reviewId })
  }

  async listReports(params: ReportListParams = {}): Promise<Paged<ReportAdmin>> {
    await this.delay()
    this.requireSession()
    const limit = params.limit ?? 20
    let items = [...this.reports]
    if (params.type) items = items.filter((r) => r.type === params.type)
    if (params.status) items = items.filter((r) => r.status === params.status)
    if (params.from) items = items.filter((r) => r.timestamp >= Date.parse(params.from as string))
    if (params.to) items = items.filter((r) => r.timestamp <= Date.parse(params.to as string))
    items.sort((a, b) => b.timestamp - a.timestamp)
    const { page, nextCursor } = paginate(items, limit, params.cursor)
    return { items: clone(page), meta: pageMeta(page, items.length, limit, nextCursor) }
  }

  async updateReport(key: string, status: 'open' | 'resolved' | 'spam'): Promise<ReportAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'reports:write')
    const report = this.reports.find((r) => r.key === key)
    if (!report) throw new ApiError(404, 'report-not-found', 'Report not found.')
    report.status = status
    this.auditLog('admin.reports.update', 'ok', { key, status })
    return clone(report)
  }

  async deleteReport(key: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'reports:delete')
    const idx = this.reports.findIndex((r) => r.key === key)
    if (idx === -1) throw new ApiError(404, 'report-not-found', 'Report not found.')
    this.reports.splice(idx, 1)
    this.auditLog('admin.reports.delete', 'ok', { key })
  }

  // ------------------------------------------------------------ ads (G6)

  async listAds(params: AdListParams = {}): Promise<Paged<AdAdmin>> {
    await this.delay()
    this.requireSession()
    // NOTE (M-3): G6a pagination is broken — nextCursor always null, cap 200.
    const page = this.ads.slice(0, 200)
    void params
    return { items: clone(page), meta: pageMeta(page, this.ads.length, 200, null) }
  }

  async createAd(body: CreateAdBody): Promise<AdAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'ads:write')
    const now = Date.now()
    const ad: AdAdmin = {
      key: newPushKey(),
      name: body.name,
      code: body.code,
      placements: body.placements,
      enabled: body.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    }
    this.ads.unshift(ad)
    this.auditLog('admin.ads.create', 'ok', { key: ad.key, name: ad.name })
    return clone(ad)
  }

  async updateAd(key: string, patch: Partial<CreateAdBody>): Promise<AdAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'ads:write')
    const ad = this.ads.find((a) => a.key === key)
    if (!ad) throw new ApiError(404, 'ad-not-found', 'Ad not found.')
    Object.assign(ad, patch, { updatedAt: Date.now() })
    this.auditLog('admin.ads.update', 'ok', { key })
    return clone(ad)
  }

  async toggleAd(key: string, enabled: boolean): Promise<AdAdmin> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'ads:write')
    const ad = this.ads.find((a) => a.key === key)
    if (!ad) throw new ApiError(404, 'ad-not-found', 'Ad not found.')
    ad.enabled = enabled
    ad.updatedAt = Date.now()
    this.auditLog('admin.ads.toggle', 'ok', { key, enabled })
    return clone(ad)
  }

  async deleteAd(key: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'ads:delete')
    const idx = this.ads.findIndex((a) => a.key === key)
    if (idx === -1) throw new ApiError(404, 'ad-not-found', 'Ad not found.')
    this.ads.splice(idx, 1)
    this.auditLog('admin.ads.delete', 'ok', { key })
  }

  async setAdsMaxPerSlot(value: number): Promise<{ adsMaxPerSlot: number }> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'ads:write')
    if (value < 1 || value > 3) {
      throw new ApiError(422, 'validation-failed', 'Ads per slot must be 1–3.', {
        details: { fields: [{ field: 'value', rule: 'range-1-3' }] },
      })
    }
    this.settings.adsMaxPerSlot = value
    this.auditLog('admin.settings.ads-max-per-slot', 'ok', { value })
    return { adsMaxPerSlot: value }
  }

  // ------------------------------------------------------------ settings (G7)

  async getSettings(): Promise<SettingsAdmin> {
    await this.delay()
    this.requireSession()
    return clone(this.settings)
  }

  async updateSettings(patch: { websiteName?: string; logoUrl?: string }): Promise<{
    changed: string[]
    settings: SettingsAdmin
  }> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'settings:write')
    const changed: string[] = []
    if (patch.websiteName !== undefined) {
      if (patch.websiteName.trim().length > 60) {
        throw new ApiError(422, 'validation-failed', 'Website name must be 60 characters or fewer.', {
          details: { fields: [{ field: 'websiteName', rule: 'max-60' }] },
        })
      }
      this.settings.websiteName = patch.websiteName.trim()
      changed.push('websiteName')
    }
    if (patch.logoUrl !== undefined) {
      this.settings.logoUrl = patch.logoUrl.trim() || undefined
      changed.push('logoUrl')
    }
    this.auditLog('admin.settings.update', 'ok', { changed })
    return { changed, settings: clone(this.settings) }
  }

  async cleanupLegacyApkLink(): Promise<{ removed: boolean; existed: boolean }> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'settings:write')
    const existed = this.settings.apkDownloadLink !== undefined
    delete this.settings.apkDownloadLink
    this.auditLog('admin.settings.cleanup-legacy-apk-link', 'ok', { existed })
    return { removed: existed, existed }
  }

  // ------------------------------------------------------------ visitors (G8)

  async listVisitors(params: VisitorListParams = {}): Promise<Paged<VisitorAdmin>> {
    await this.delay()
    const session = this.requireSession()
    const limit = params.limit ?? 20
    let items = [...this.visitors]
    if (params.from) items = items.filter((v) => (v.lastVisit ?? 0) >= Date.parse(params.from as string))
    if (params.to) items = items.filter((v) => (v.lastVisit ?? 0) <= Date.parse(params.to as string))
    items.sort((a, b) => (b.lastVisit ?? 0) - (a.lastVisit ?? 0))
    const { page, nextCursor } = paginate(items, limit, params.cursor)
    const unmasked = params.unmasked === true && this.hasCapability(session, 'analytics:read-unmasked')
    if (params.unmasked === true && !this.hasCapability(session, 'analytics:read-unmasked')) {
      throw new ApiError(403, 'missing-capability', 'Unmasked visitor data needs the analytics:read-unmasked capability.', {
        details: { capability: 'analytics:read-unmasked' },
      })
    }
    const out: VisitorAdmin[] = page.map((v) =>
      unmasked ? { ...clone(v), unmasked: true } : toMaskedVisitor(v),
    )
    return { items: out, meta: pageMeta(page, items.length, limit, nextCursor, { unmasked }) }
  }

  async getVisitor(key: string): Promise<VisitorDetail> {
    await this.delay()
    const session = this.requireSession()
    const visitor = this.visitors.find((v) => v.key === key)
    if (!visitor) throw new ApiError(404, 'visitor-not-found', 'Visitor not found.')
    if (this.hasCapability(session, 'analytics:read-unmasked')) {
      return { ...clone(visitor), unmasked: true }
    }
    const masked = toMaskedVisitor(visitor)
    return {
      ...masked,
      visitHistory: visitor.visitHistory,
      battery: undefined,
      screen: undefined,
      deviceToken: undefined,
    }
  }

  async deleteVisitorHistory(key: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'analytics:write')
    const visitor = this.visitors.find((v) => v.key === key)
    if (!visitor) throw new ApiError(404, 'visitor-not-found', 'Visitor not found.')
    visitor.visitHistory = []
    this.auditLog('admin.visitors.delete-history', 'ok', { key })
  }

  async deleteVisitor(key: string): Promise<void> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'analytics:write')
    const idx = this.visitors.findIndex((v) => v.key === key)
    if (idx === -1) throw new ApiError(404, 'visitor-not-found', 'Visitor not found.')
    this.visitors.splice(idx, 1)
    this.auditLog('admin.visitors.delete', 'ok', { key })
  }

  async deleteAllVisitors(): Promise<{ deleted: number }> {
    await this.delay()
    const session = this.requireSession()
    this.requireCapability(session, 'analytics:write')
    const deleted = this.visitors.length
    this.visitors = []
    this.auditLog('admin.visitors.delete-all', 'ok', { deleted })
    return { deleted }
  }

  // ------------------------------------------------------------ audit (G9a only)

  async listAudit(params: AuditListParams = {}): Promise<Paged<AuditEntry>> {
    await this.delay()
    this.requireSession()
    const limit = params.limit ?? 20
    let items = [...this.audit].sort((a, b) => b.ts - a.ts)
    if (params.actor) {
      const q = params.actor.toLowerCase()
      items = items.filter((e) => (e.actor?.adminKey ?? e.actor?.type ?? '').toLowerCase().includes(q))
    }
    if (params.action) {
      const q = params.action.toLowerCase()
      items = items.filter((e) => e.action.toLowerCase().includes(q))
    }
    if (params.from) items = items.filter((e) => e.ts >= Date.parse(params.from as string))
    if (params.to) items = items.filter((e) => e.ts <= Date.parse(params.to as string))
    const { page, nextCursor } = paginate(items, limit, params.cursor)
    return { items: clone(page), meta: pageMeta(page, items.length, limit, nextCursor) }
  }

  // ------------------------------------------------------------ export (G11)

  async exportData(): Promise<ExportPayload> {
    await this.delay()
    this.requireSession()
    const users = this.users.map((u) => {
      const { ...rest } = u
      return rest
    })
    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: 3,
      unmasked: false,
      excludedNodes: [
        'credentials',
        'adminTotp',
        'adminSessions',
        'adminChallenges',
        'rateLimits',
        'idempotency',
        'downloadIdempotency',
      ],
      nodes: {
        apps: clone(this.apps),
        users,
        settings: { ...clone(this.settings), apkDownloadLink: undefined },
        ads: clone(this.ads),
        reports: clone(this.reports),
        analytics: { daily: clone(mockDailySeries) },
        adStats: clone(mockAdStats),
        appStats: {},
        visitors: clone(this.visitors),
        admins: [{ adminKey: 'admin1', email: MOCK_ADMIN.email, username: MOCK_ADMIN.username }],
        adminActivity: clone(this.audit.filter((e) => e.source === 'adminActivity')),
        auditLog: clone(this.audit.filter((e) => e.source === 'auditLog')),
      },
    }
  }

  async downloadExport(): Promise<{ filename: string; blob: Blob }> {
    const payload = await this.exportData()
    const filename = `sayem-backup-${new Date().toISOString().slice(0, 10)}.json`
    return {
      filename,
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    }
  }

  // ------------------------------------------------------------ credentials (G12)

  async updateCredentials(body: UpdateCredentialsBody): Promise<CredentialsResult> {
    await this.delay()
    this.requireSession()
    if (body.email !== undefined) {
      // Email change is a documented 501 (contract G12).
      throw new ApiError(501, 'field-not-supported', 'Email change is not supported by the backend.')
    }
    let usernameChanged = false
    let passwordChanged = false
    if (body.username !== undefined) {
      if (!/^[A-Za-z0-9._-]{3,60}$/.test(body.username)) {
        throw new ApiError(422, 'validation-failed', 'Username must be 3–60 characters: letters, digits, dot, dash or underscore.', {
          details: { fields: [{ field: 'username', rule: 'username-format' }] },
        })
      }
      usernameChanged = true
    }
    if (body.newPassword !== undefined) {
      if (body.currentPassword !== MOCK_ADMIN.password) {
        throw new ApiError(401, 'invalid-credentials', 'Current password is wrong.')
      }
      if (body.newPassword.length < 6 || body.newPassword.length > 128) {
        throw new ApiError(422, 'validation-failed', 'New password must be 6–128 characters.', {
          details: { fields: [{ field: 'newPassword', rule: 'length-6-128' }] },
        })
      }
      if (!body.code || !/^\d{6}$/.test(body.code) || body.code === '000000') {
        throw new ApiError(401, 'totp-invalid', 'A fresh TOTP code is required for a password change.')
      }
      passwordChanged = true
    }
    if (usernameChanged || passwordChanged) {
      this.auditLog('admin.credentials.update', 'ok', { usernameChanged, passwordChanged })
    }
    return {
      usernameChanged,
      passwordChanged,
      sessionsRevoked: passwordChanged,
      envVerifierRevoked: passwordChanged,
      envUpdateRequired: false,
      envVariableName: passwordChanged ? 'ADMIN_PASSWORD_VERIFIER' : null,
    }
  }
}

/** Deterministic fake QR SVG (mock only — the real QR comes from the backend). */
function mockQrSvg(secret: string): string {
  let cells = ''
  const size = 21
  const cell = 8
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on =
        (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
          ? (x % 6 !== 0 && y % 6 !== 0) || x === 0 || x === 6 || y === 0 || y === 6
          : (x * 7 + y * 13 + secret.length) % 3 === 0
      if (on) cells += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size * cell} ${size * cell}" fill="#111111"><rect width="100%" height="100%" fill="#ffffff"/>${cells}</svg>`
}

/** The singleton mock implementation used in mock mode. */
export const mockApi: MockAdminApi = new MockAdminApi()

/** Fresh mock instance (tests, Mock Controls reset). */
export function createMockApi(): MockAdminApi {
  const api = new MockAdminApi()
  api.controls.setLatency(0)
  return api
}
