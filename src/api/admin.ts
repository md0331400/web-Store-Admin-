// Typed admin API functions (F1–F7, G1–G12) — contract §2–3.
// This is the ONE interface every feature module uses. The mock adapter
// (src/mock/adapter.ts) implements the exact same interface against local
// data, so swapping VITE_API_MODE never rewrites UI.
// Nothing here invents an endpoint or a request field.

import { apiDownload, apiRequest, newIdempotencyKey } from './client'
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
} from './types'

export interface AdminApi {
  // -- auth (F1–F7)
  login(identifier: string, password: string): Promise<LoginChallenge>
  verifyTotp(challengeToken: string, code?: string, recoveryCode?: string): Promise<SessionResult>
  getSession(): Promise<SessionInfo>
  logout(revokeAllDevices?: boolean): Promise<void>
  enrollTotp(code: string): Promise<EnrollResult>
  confirmTotp(code: string): Promise<ConfirmTotpResult>
  regenerateRecovery(code: string): Promise<ConfirmTotpResult>
  // -- dashboard / analytics
  getDashboard(range?: string): Promise<DashboardData>
  getTraffic(range?: string): Promise<TrafficData>
  getAdStats(range?: string): Promise<AdStats>
  // -- apps (G2)
  listApps(params?: AppListParams): Promise<Paged<AppAdmin>>
  getApp(key: string): Promise<AppAdmin>
  createApp(body: AppWriteBody): Promise<AppAdmin>
  updateApp(key: string, patch: Partial<AppWriteBody>): Promise<AppAdmin>
  deleteApp(key: string): Promise<void>
  publishApp(key: string): Promise<PublishResult>
  unpublishApp(key: string): Promise<PublishResult>
  featureApp(key: string): Promise<PublishResult>
  unfeatureApp(key: string): Promise<PublishResult>
  // -- users (G3)
  listUsers(params?: UserListParams): Promise<Paged<UserAdmin>>
  getUser(key: string): Promise<UserAdminDetail>
  createUser(body: CreateUserBody): Promise<CreateUserResult>
  updateUser(key: string, patch: { blocked: boolean }): Promise<UserAdmin>
  deleteUser(key: string, deleteAuthUser: boolean): Promise<DeleteUserResult>
  resetUserPassword(key: string): Promise<PasswordResetResult>
  // -- reviews / reports (G4, G5)
  listReviews(params?: ReviewListParams): Promise<Paged<ReviewAdmin>>
  deleteReview(appKey: string, reviewId: string): Promise<void>
  listReports(params?: ReportListParams): Promise<Paged<ReportAdmin>>
  updateReport(key: string, status: 'open' | 'resolved' | 'spam'): Promise<ReportAdmin>
  deleteReport(key: string): Promise<void>
  // -- ads (G6)
  listAds(params?: AdListParams): Promise<Paged<AdAdmin>>
  createAd(body: CreateAdBody): Promise<AdAdmin>
  updateAd(key: string, patch: Partial<CreateAdBody>): Promise<AdAdmin>
  toggleAd(key: string, enabled: boolean): Promise<AdAdmin>
  deleteAd(key: string): Promise<void>
  setAdsMaxPerSlot(value: number): Promise<{ adsMaxPerSlot: number }>
  // -- settings (G7)
  getSettings(): Promise<SettingsAdmin>
  updateSettings(patch: { websiteName?: string; logoUrl?: string }): Promise<{
    changed: string[]
    settings: SettingsAdmin
  }>
  cleanupLegacyApkLink(): Promise<{ removed: boolean; existed: boolean }>
  // -- visitors (G8)
  listVisitors(params?: VisitorListParams): Promise<Paged<VisitorAdmin>>
  getVisitor(key: string): Promise<VisitorDetail>
  deleteVisitorHistory(key: string): Promise<void>
  deleteVisitor(key: string): Promise<void>
  deleteAllVisitors(): Promise<{ deleted: number }>
  // -- audit (G9a only — G9b is deliberately NOT wired, plan §4.9)
  listAudit(params?: AuditListParams): Promise<Paged<AuditEntry>>
  // -- export (G11)
  exportData(): Promise<ExportPayload>
  downloadExport(): Promise<{ filename: string; blob: Blob }>
  // -- credentials (G12)
  updateCredentials(body: UpdateCredentialsBody): Promise<CredentialsResult>
}

class LiveAdminApi implements AdminApi {
  login(identifier: string, password: string): Promise<LoginChallenge> {
    return apiRequest<LoginChallenge>('/v1/admin/auth/login', {
      method: 'POST',
      body: { identifier, password },
      auth: false,
    })
  }

  verifyTotp(challengeToken: string, code?: string, recoveryCode?: string): Promise<SessionResult> {
    const body: Record<string, string> = { challengeToken }
    // Closed schema: exactly one of code / recoveryCode (contract F2).
    if (code !== undefined) body.code = code
    else if (recoveryCode !== undefined) body.recoveryCode = recoveryCode
    return apiRequest<SessionResult>('/v1/admin/auth/totp', {
      method: 'POST',
      body,
      auth: false,
    })
  }

  getSession(): Promise<SessionInfo> {
    return apiRequest<SessionInfo>('/v1/admin/auth/session')
  }

  async logout(revokeAllDevices = true): Promise<void> {
    await apiRequest<void>('/v1/admin/auth/logout', {
      method: 'POST',
      body: { revokeAllDevices },
    })
  }

  enrollTotp(code: string): Promise<EnrollResult> {
    // Step-up: a fresh TOTP code is passed even though the backend does not
    // yet enforce it (audit H-2) — the call keeps working after the fix.
    return apiRequest<EnrollResult>('/v1/admin/auth/totp/enroll', {
      method: 'POST',
      body: { code },
    })
  }

  confirmTotp(code: string): Promise<ConfirmTotpResult> {
    return apiRequest<ConfirmTotpResult>('/v1/admin/auth/totp/confirm', {
      method: 'POST',
      body: { code },
    })
  }

  regenerateRecovery(code: string): Promise<ConfirmTotpResult> {
    // F7's recoveryCode field is dead (audit M-5) — fresh TOTP code only.
    return apiRequest<ConfirmTotpResult>('/v1/admin/auth/totp/recovery/regenerate', {
      method: 'POST',
      body: { code },
    })
  }

  getDashboard(range?: string): Promise<DashboardData> {
    return apiRequest<DashboardData>('/v1/admin/dashboard', { query: { range } })
  }

  getTraffic(range?: string): Promise<TrafficData> {
    return apiRequest<TrafficData>('/v1/admin/analytics/traffic', { query: { range } })
  }

  getAdStats(range?: string): Promise<AdStats> {
    return apiRequest<AdStats>('/v1/admin/ad-stats', { query: { range } })
  }

  listApps(params: AppListParams = {}): Promise<Paged<AppAdmin>> {
    return apiRequest<Paged<AppAdmin>>('/v1/admin/apps', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  getApp(key: string): Promise<AppAdmin> {
    return apiRequest<AppAdmin>(`/v1/admin/apps/${encodeURIComponent(key)}`)
  }

  createApp(body: AppWriteBody): Promise<AppAdmin> {
    return apiRequest<AppAdmin>('/v1/admin/apps', {
      method: 'POST',
      body,
      idempotencyKey: newIdempotencyKey(),
    })
  }

  updateApp(key: string, patch: Partial<AppWriteBody>): Promise<AppAdmin> {
    return apiRequest<AppAdmin>(`/v1/admin/apps/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: patch,
    })
  }

  async deleteApp(key: string): Promise<void> {
    await apiRequest<void>(`/v1/admin/apps/${encodeURIComponent(key)}`, { method: 'DELETE' })
  }

  publishApp(key: string): Promise<PublishResult> {
    return apiRequest<PublishResult>(`/v1/admin/apps/${encodeURIComponent(key)}/publish`, {
      method: 'POST',
      body: {},
    })
  }

  unpublishApp(key: string): Promise<PublishResult> {
    return apiRequest<PublishResult>(`/v1/admin/apps/${encodeURIComponent(key)}/unpublish`, {
      method: 'POST',
      body: {},
    })
  }

  featureApp(key: string): Promise<PublishResult> {
    return apiRequest<PublishResult>(`/v1/admin/apps/${encodeURIComponent(key)}/feature`, {
      method: 'POST',
      body: {},
    })
  }

  unfeatureApp(key: string): Promise<PublishResult> {
    return apiRequest<PublishResult>(`/v1/admin/apps/${encodeURIComponent(key)}/unfeature`, {
      method: 'POST',
      body: {},
    })
  }

  listUsers(params: UserListParams = {}): Promise<Paged<UserAdmin>> {
    return apiRequest<Paged<UserAdmin>>('/v1/admin/users', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  getUser(key: string): Promise<UserAdminDetail> {
    return apiRequest<UserAdminDetail>(`/v1/admin/users/${encodeURIComponent(key)}`)
  }

  createUser(body: CreateUserBody): Promise<CreateUserResult> {
    return apiRequest<CreateUserResult>('/v1/admin/users', {
      method: 'POST',
      body,
      idempotencyKey: newIdempotencyKey(),
    })
  }

  updateUser(key: string, patch: { blocked: boolean }): Promise<UserAdmin> {
    return apiRequest<UserAdmin>(`/v1/admin/users/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: patch,
    })
  }

  deleteUser(key: string, deleteAuthUser: boolean): Promise<DeleteUserResult> {
    return apiRequest<DeleteUserResult>(`/v1/admin/users/${encodeURIComponent(key)}`, {
      method: 'DELETE',
      query: { deleteAuthUser: deleteAuthUser ? 'true' : 'false' },
    })
  }

  resetUserPassword(key: string): Promise<PasswordResetResult> {
    return apiRequest<PasswordResetResult>(`/v1/admin/users/${encodeURIComponent(key)}/password-reset`, {
      method: 'POST',
      body: {},
    })
  }

  listReviews(params: ReviewListParams = {}): Promise<Paged<ReviewAdmin>> {
    return apiRequest<Paged<ReviewAdmin>>('/v1/admin/reviews', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  async deleteReview(appKey: string, reviewId: string): Promise<void> {
    await apiRequest<void>(
      `/v1/admin/reviews/${encodeURIComponent(appKey)}/${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' },
    )
  }

  listReports(params: ReportListParams = {}): Promise<Paged<ReportAdmin>> {
    return apiRequest<Paged<ReportAdmin>>('/v1/admin/reports', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  updateReport(key: string, status: 'open' | 'resolved' | 'spam'): Promise<ReportAdmin> {
    return apiRequest<ReportAdmin>(`/v1/admin/reports/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: { status },
    })
  }

  async deleteReport(key: string): Promise<void> {
    await apiRequest<void>(`/v1/admin/reports/${encodeURIComponent(key)}`, { method: 'DELETE' })
  }

  listAds(params: AdListParams = {}): Promise<Paged<AdAdmin>> {
    return apiRequest<Paged<AdAdmin>>('/v1/admin/ads', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  createAd(body: CreateAdBody): Promise<AdAdmin> {
    return apiRequest<AdAdmin>('/v1/admin/ads', {
      method: 'POST',
      body,
      idempotencyKey: newIdempotencyKey(),
    })
  }

  updateAd(key: string, patch: Partial<CreateAdBody>): Promise<AdAdmin> {
    return apiRequest<AdAdmin>(`/v1/admin/ads/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: patch,
    })
  }

  toggleAd(key: string, enabled: boolean): Promise<AdAdmin> {
    return apiRequest<AdAdmin>(`/v1/admin/ads/${encodeURIComponent(key)}/toggle`, {
      method: 'POST',
      body: { enabled },
    })
  }

  async deleteAd(key: string): Promise<void> {
    await apiRequest<void>(`/v1/admin/ads/${encodeURIComponent(key)}`, { method: 'DELETE' })
  }

  setAdsMaxPerSlot(value: number): Promise<{ adsMaxPerSlot: number }> {
    return apiRequest<{ adsMaxPerSlot: number }>('/v1/admin/settings/ads-max-per-slot', {
      method: 'PUT',
      body: { value },
    })
  }

  getSettings(): Promise<SettingsAdmin> {
    return apiRequest<SettingsAdmin>('/v1/admin/settings')
  }

  updateSettings(patch: { websiteName?: string; logoUrl?: string }): Promise<{
    changed: string[]
    settings: SettingsAdmin
  }> {
    return apiRequest<{ changed: string[]; settings: SettingsAdmin }>('/v1/admin/settings', {
      method: 'PATCH',
      body: patch,
    })
  }

  cleanupLegacyApkLink(): Promise<{ removed: boolean; existed: boolean }> {
    return apiRequest<{ removed: boolean; existed: boolean }>(
      '/v1/admin/settings/cleanup-legacy-apk-link',
      { method: 'POST', body: {} },
    )
  }

  listVisitors(params: VisitorListParams = {}): Promise<Paged<VisitorAdmin>> {
    return apiRequest<Paged<VisitorAdmin>>('/v1/admin/visitors', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  getVisitor(key: string): Promise<VisitorDetail> {
    return apiRequest<VisitorDetail>(`/v1/admin/visitors/${encodeURIComponent(key)}`)
  }

  async deleteVisitorHistory(key: string): Promise<void> {
    await apiRequest<void>(`/v1/admin/visitors/${encodeURIComponent(key)}/history`, {
      method: 'DELETE',
    })
  }

  async deleteVisitor(key: string): Promise<void> {
    await apiRequest<void>(`/v1/admin/visitors/${encodeURIComponent(key)}`, { method: 'DELETE' })
  }

  deleteAllVisitors(): Promise<{ deleted: number }> {
    return apiRequest<{ deleted: number }>('/v1/admin/visitors', {
      method: 'DELETE',
      query: { confirm: 'all' },
    })
  }

  listAudit(params: AuditListParams = {}): Promise<Paged<AuditEntry>> {
    return apiRequest<Paged<AuditEntry>>('/v1/admin/audit', {
      query: { ...params, limit: params.limit ?? 20 },
    })
  }

  exportData(): Promise<ExportPayload> {
    return apiRequest<ExportPayload>('/v1/admin/export')
  }

  async downloadExport(): Promise<{ filename: string; blob: Blob }> {
    const res = await apiDownload('/v1/admin/export')
    const disposition = res.headers.get('Content-Disposition') ?? ''
    const match = /filename="?([^"]+)"?/.exec(disposition)
    const filename = match?.[1] ?? `sayem-backup-${new Date().toISOString().slice(0, 10)}.json`
    return { filename, blob: await res.blob() }
  }

  updateCredentials(body: UpdateCredentialsBody): Promise<CredentialsResult> {
    return apiRequest<CredentialsResult>('/v1/admin/credentials', {
      method: 'PATCH',
      body,
    })
  }
}

/** The live (real-backend) implementation. Inactive while VITE_API_MODE=mock. */
export const liveApi: AdminApi = new LiveAdminApi()
