# API coverage matrix — Admin Panel vs backend contract

Source of truth: `API-CONTRACT.md` (76 ops, `md0331400/api.amisayem`,
`lib/route-table.js`). This table lists every F/G operation, whether the panel
wires it, and the notes that matter for the UI. Public (A), storefront-auth (B),
review/report (C), download (D) and beacon (E) operations are **not** panel
operations — the panel is admin-only and never calls them (COV-01 records the
22 contract ops the frontend never calls as intentionally unused).

Status: **Wired** = the panel calls it · **Gated** = wired but the default
admin lacks the capability, so the control renders disabled with an explanation
· **Not wired** = deliberately absent, with the reason.

## Auth (F1–F7)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| F1 | POST `/v1/admin/auth/login` | Wired (auth) | Returns a challenge, never a session. 403 `totp-enrollment-required` → bootstrap help screen. |
| F2 | POST `/v1/admin/auth/totp` | Wired (auth) | Challenge + TOTP code **or** recovery code (exactly one). 5 attempts burn the challenge. |
| F3 | GET `/v1/admin/auth/session` | Wired (auth) | Session identity + capabilities, re-read on load. `totp.lastVerifiedAt` is always null (L-1) — shown as "—". |
| F4 | POST `/v1/admin/auth/logout` | Wired (logout) | Revokes **all** sessions by default; confirm dialog says so. |
| F5 | POST `/v1/admin/auth/totp/enroll` | Wired (security) | Passes a fresh TOTP code even though the backend does not yet enforce step-up (H-2) — keeps working after the fix. |
| F6 | POST `/v1/admin/auth/totp/confirm` | Wired (security) | Returns the 10 recovery codes once. F6 rate limit never enforced server-side (H-3) — backend-only. |
| F7 | POST `/v1/admin/auth/totp/recovery/regenerate` | Wired (security) | Fresh TOTP code only. **M-5:** the `recoveryCode` field is dead — the UI never offers it. |
| F8 | shell-only TOTP reset | Not wired | Deliberately never HTTP (it would be a 2FA bypass). Help text only. |
| Bootstrap | shell-only first enrollment | Not wired | `tools/admin-totp-bootstrap.mjs`, interactive terminal only. Help text only. |

## Dashboard / analytics (G1, G10)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G1 | GET `/v1/admin/dashboard` | Wired (overview) | Counts only. **M-4:** custom `?from=&to=` → 422 — preset ranges only (7d/30d/90d). Download total is `max(apps sum, appStats)` (R-13) — displayed as-is. |
| G10 | GET `/v1/admin/analytics/traffic` | Wired (analytics) | Server aggregates only. No per-app time series, no raw event export. Beacons are best-effort (R-17) — totals are a lower bound. |

## Applications (G2)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G2a | GET `/v1/admin/apps` | Wired (apps) | **M-2:** `published` filter is dead code — filtered client-side, labelled. |
| G2b | POST `/v1/admin/apps` | Wired (apps) | Idempotency-Key required (fresh UUID per create). Form requires `packageName`/`versionCode`/`versionName` (M-13). No APK upload — GitHub-hosted URL only, host allowlist enforced. |
| G2c | GET `/v1/admin/apps/{key}` | Wired (apps) | Detail view. |
| G2d | PATCH `/v1/admin/apps/{key}` | Wired (apps) | Preserves `downloads`/`reviews`/`createdAt`. No delete-and-recreate flow. Slug-change warning on name/category/packageName edits (R-11). |
| G2e | DELETE `/v1/admin/apps/{key}` | Wired (apps) | Typed confirmation. Dialog states deletion destroys the record, nested reviews, and download count. |
| G2f | POST `…/publish\|unpublish\|feature\|unfeature` | Wired (apps) | One leaf per call, audit-logged. |

## Users (G3)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G3a | GET `/v1/admin/users` | Wired (users) | Masked list. **M-2:** `blocked` filter is dead — client-side, labelled. |
| G3b | GET `/v1/admin/users/{key}` | Wired (users) | Unmasked detail, audit-logged by the backend. |
| G3c | PATCH `/v1/admin/users/{key}` | Wired (users) | `blocked` only. No profile-field editing exists — name/email/phone/gender are labelled read-only. |
| G3d | DELETE `/v1/admin/users/{key}` | Wired (users) | `deleteAuthUser` is an explicit checkbox (default false). Dialog states reviews/reports are orphaned (M-11). |
| G3e | POST `…/password-reset` | Wired (users) | 202 accepted; server sends the email when `FIREBASE_WEB_API_KEY` is set. |
| G3f | POST `/v1/admin/users` | Wired (users) | Idempotency-Key required. **M-7:** no server duplicate/format validation — the form validates first and handles 500s gracefully. Phone-only accounts cannot sign in (R-16) — warned in the form. |

## Reviews / reports (G4, G5)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G4a | GET `/v1/admin/reviews` | Wired (reviews) | **M-3:** pagination broken (`nextCursor` always null, 200-item cap) — client-side pagination over the fetched 200, cap labelled. |
| G4b | DELETE `/v1/admin/reviews/{appKey}/{reviewId}` | Wired (reviews) | Confirm dialog. No approve/hide/reply/bulk actions exist — not faked. No single-review GET — detail shows the list row only. Review stats are computed from the loaded page and labelled as such. |
| G5a | GET `/v1/admin/reports` | Wired (reports) | List + filters. No single-report GET — detail shows the list row only. |
| G5b | PATCH `/v1/admin/reports/{key}` | Wired (reports) | Status `open`/`resolved`/`spam`. |
| G5c | DELETE `/v1/admin/reports/{key}` | Wired (reports) | Confirm dialog. Deleting a review does **not** delete its auto-report (contract §7). |

## Advertisements (G6)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G6a | GET `/v1/admin/ads` | Wired (ads) | **M-3:** pagination broken (`nextCursor` always null, 200-item cap) — client-side pagination, cap labelled. |
| G6b | POST `/v1/admin/ads` | Wired (ads) | Idempotency-Key required (fresh UUID per create). **L-6:** a key collides on same name + same-length code — the form warns that re-creating such an ad may 409. |
| G6c | PATCH `/v1/admin/ads/{key}` | Wired (ads) | Edit form. No single-ad GET exists — edit loads the ad from the G6a list. |
| G6d | POST `/v1/admin/ads/{key}/toggle` | Wired (ads) | Enable/disable button. |
| G6e | DELETE `/v1/admin/ads/{key}` | Wired (ads) | Confirm dialog. |
| G6f | PUT `/v1/admin/settings/ads-max-per-slot` | Wired (settings) | Value 1–3, control lives on the Settings page. |
| G6g | GET `/v1/admin/ad-stats` | Wired (ads, analytics) | Leaders, per-slot, daily. |
| — | scheduling / expiry / preview | Not wired | No such endpoints exist — labelled "not supported", never faked. |

## Settings (G7)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G7a | GET `/v1/admin/settings` | Wired (settings) | Read. |
| G7b | PATCH `/v1/admin/settings` | Wired (settings) | **Only `websiteName` (≤60) and `logoUrl` (image-host allowlist) are writable.** Every other setting is shown read-only. |
| G7c | POST `/v1/admin/settings/cleanup-legacy-apk-link` | Wired (settings) | Delete-only cleanup, typed confirmation. **There is no APK-download-link setter** — no "set APK link" control exists anywhere. |

## Visitors (G8)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G8a | GET `/v1/admin/visitors` | Wired (visitors) | Masked by default. Unmasked (`?unmasked=true`) needs `analytics:read-unmasked` — **Gated**: the toggle is disabled with a CapabilityNote; every honoured unmasked read is audit-logged by the backend. |
| G8b | GET `/v1/admin/visitors/{key}` | Wired (visitors) | Detail incl. `visitHistory`. Masked unless the capability is present. |
| G8c | DELETE `…/history` | **Gated** (visitors) | Needs `analytics:write` (not in the default set) — button disabled with a CapabilityNote. |
| G8d | DELETE `/v1/admin/visitors/{key}` | **Gated** (visitors) | Needs `analytics:write` — button disabled with a CapabilityNote. |
| G8e | DELETE `/v1/admin/visitors?confirm=all` | **Gated** (visitors) | Needs `analytics:write` — button disabled with a CapabilityNote; when granted, typed `DELETE` confirmation + export-first warning. |
| — | — | — | The `visitors` node is legacy/frozen (R-13): no backend writer, so the list may be stale or empty — labelled in the UI. |

## Audit (G9)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G9a | GET `/v1/admin/audit` | Wired (audit) | Merged `auditLog` + `adminActivity`, newest first, labelled by `source`. **M-12:** B5/B9 user mutations are not audited — the UI never claims full coverage. No retention policy — the UI paginates and never fetches the whole log at once. |
| G9b | DELETE `/v1/admin/audit?confirm=all` | **Deliberately NOT wired** | Clears only the legacy `adminActivity` node; `auditLog` is append-only and can never be cleared through the API (R-22). Needs `audit:write` (not default). Offering a "clear audit log" button would be a lie and a forensic hazard — there is no clear-all/delete-all control anywhere in the panel. |

## Export / credentials (G11, G12)

| Op | Endpoint | Panel | Notes |
|---|---|---|---|
| G11 | GET `/v1/admin/export` | Wired (settings) | Downloads `sayem-backup-<date>.json` (schema v3). Labelled **secondary snapshot — NOT a restore point**: it excludes `credentials`, `adminTotp`, `adminSessions`, `adminChallenges`, `rateLimits`, idempotency nodes. The true restore point is the Firebase Console full export. Unmasked export needs `analytics:read-unmasked` and is audit-logged. |
| G12 | PATCH `/v1/admin/credentials` | Wired (security) | Username + password change with current password + fresh TOTP code (step-up). Submitting `email` → backend 501 — the form labels email "not supported" and never sends it. Password change revokes other sessions and stamps `envVerifierRevokedAt`. |
| G13 | campaign-link builder | Not wired (no endpoint) | Pure client-side string building; no backend call. Not implemented in this phase. |

## Missing endpoints / capabilities (backend work or explicit decisions)

| Missing | Panel handling |
|---|---|
| APK/file upload endpoint | Link-only: GitHub-hosted APK URL field with host allowlist; note that upload needs a future backend capability. |
| Admin/role/capability management (list/create/grant/revoke) | Console + shell-only; Security page labels it so, never a fake form. |
| Session management (list, revoke by id, refresh) | No refresh endpoint — 1 h hard expiry, session countdown, re-login on expiry. F4 revokes all sessions. |
| Health/version endpoint (`GET /v1/health` does not exist) | Not built; the panel distinguishes failures only by status/error envelope. |
| Single review / single report GET | Detail-from-row (list row data only). |
| Review statistics endpoint | Stats computed from the loaded page, labelled as such. |
| User profile editing | Read-only labels; G3c is `blocked`-only. |
| APK download-link setter | No control; G7c delete-only is wired. |
| Review moderation depth (approve/hide/reply/bulk) | List + delete only. |
| Audit-log clearing | Deliberately never built (see G9b above). |
| Email verification (H-5) | Backend work; `emailVerified` state will be surfaced once the backend provides it. |

## Backend defects the UI works around

| Defect | Effect | UI handling |
|---|---|---|
| M-2 | G2a `published` + G3a `blocked` filters dead | Client-side filter over the fetched page, labelled "client-side filter" |
| M-3 | G4a + G6a pagination broken (`nextCursor` always null, 200 cap) | Client-side pagination over the fetched 200, cap labelled |
| M-4 | G1 custom range → 422 | Preset ranges only (7d/30d/90d) |
| M-5 | F7 `recoveryCode` field dead | Fresh TOTP code only; no recovery-code path offered |
| M-7 | G3f no duplicate/format validation, raw 500s | Client-side validation + graceful 500 handling |
| M-8 | Idempotency TOCTOU race (no CAS) | Fresh UUID per create; no auto-retry with a new key on 409 |
| M-9 | G8c/G8d/G8e + G9b + unmasked reads are Console-only for default admins | Capability gating with explanations (never hidden, never bypassed) |
| M-11 | G3d orphans reviews/reports, can half-delete | Delete dialog states the orphan consequence |
| M-12 | Audit gaps (B5/B9 unaudited, unbounded log, no retention) | No full-coverage claim; pagination + loading states |
| M-13 | Old apps had no `packageName`/`versionCode` | Create form requires them |
| H-1 | REST-transaction CAS broken | Idempotency + lockout behaviour untrustworthy until staging verification |
| H-2 | Step-up unenforced for F5/G12 | UI still passes a fresh TOTP code on both calls |
| H-3 | F6 `totp-attempt` rate limit never enforced | UI cannot fix; backend-only |
| H-4 | Backend source publicly served (`/lib/*.js` 200) | Panel unaffected directly; backend hardening item |
| H-5 | No email verification anywhere | Backend work |
| C-1 | B1 signup account takeover | Panel does not use B1, but blocks production trust until fixed |
| L-1 | F3 `lastVerifiedAt` always null | Displayed as "—" |
| L-6 | G6b idempotency key collides on same name + code length | Warning in the ad form; 409 surfaced as a client error |
| R-13 | `visitors` node legacy/frozen; G1 download total is `max(apps sum, appStats)` | Labelled in Visitors/Analytics; G1 number displayed as-is |
| R-22 | G9b clears legacy only, never the true log | G9b not wired (see above) |
