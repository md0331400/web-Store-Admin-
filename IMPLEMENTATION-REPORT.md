# Sayem WebStore — Separate Admin Panel: Final Implementation Report

**Phases 1–9 (frontend) — complete.** Phase 10 (backend security fixes) is
**NOT** authorized and is **NOT** started; it needs a separate "Coding start".

- **Date:** 2026-12-07
- **Stack:** Vite 6.4.6, React 19.3.1, TypeScript ~5.9, React Router 7.18.7,
  lucide-react 1.88.0, Vitest 3.2.7 + React Testing Library, ESLint 9.39.5,
  hand-written CSS design system. Node v24.22.1, npm 10.9.4.
- **Mode:** `VITE_API_MODE=mock` is the default. The real API client is fully
  implemented and typed but remains **inactive** in mock mode. No production
  API calls, no Firebase SDK/config, no secrets in code.
- **Design:** dark-first professional dashboard — dark charcoal surfaces
  (`--bg #0a0a0a`, `--card #161616`), warm orange accent (`#ff8c42`), system
  font stack, English UI.

## A. Summary

The stale single-file panel (`index.html`, 2026-07-24) is replaced by a full
13-section admin dashboard built frontend-first against the documented API
contract (76 ops, F1–F7 + G1–G12). Every section is a real, working module:
mock auth (F1 challenge → F2 session, TOTP, recovery codes, F5/F6 enrollment,
F7 regeneration, G12 credentials), dashboard, applications, users, reviews,
reports, ads, visitors, analytics, settings, activity logs, profile, logout.
Every module has loading / data / empty / error / retry states, functional
mock CRUD, validation, search/filter/pagination, confirm dialogs for
destructive actions, and toast feedback. Capability-gated controls reflect the
backend's capability model (visitor unmasked reads and deletes are gated and
labelled, not bypassed). The audit log is append-only — G9b (delete) is
deliberately **not wired**. No APK upload — GitHub-hosted APK URL field only,
with the explanation that upload needs a future backend capability.

Verification (all run and inspected by the coordinator, 2026-12-07):
`npm run typecheck` clean, `npm run lint` clean, `npm test` **140/140 across
24 files**, `npm run build` succeeds (`dist/` 572K), and the production build
serves correctly (`vite preview`: index 200, JS bundle 200).

## B. File / folder structure

```
admin-panel/
├── .env.example            # placeholders only (VITE_API_BASE_URL, VITE_API_MODE=mock)
├── .github/workflows/ci.yml # Node 24: npm ci → typecheck → lint → test → build
├── README.md               # setup, mock/live modes, mock credential, deployment gates
├── IMPLEMENTATION-REPORT.md # this report
├── docs/
│   ├── api-matrix.md       # every F/G op: wired / gated / not wired + defect notes
│   └── mock-mode.md        # mock adapter behaviour + switching to live
├── index.html  vercel.json  vite.config.ts  vitest.config.ts  tsconfig*.json
├── eslint.config.js  vitest.setup.ts  package.json  package-lock.json
├── public/favicon.svg
├── dist/                   # production build output (index.html + 1 JS + 1 CSS)
└── src/
    ├── main.tsx  App.tsx  routes.tsx  config.ts  index.css
    ├── api/                # types.ts, client.ts (fetch wrapper), admin.ts
    │                       # (AdminApi interface + LiveAdminApi), index.ts
    │                       # (mode selection: mock default, live only if set)
    ├── lib/                # errors.ts, format.ts, validation.ts
    ├── mock/               # adapter.ts (MockAdminApi, 400 ms latency,
    │                       # mirrors defects M-2/M-3, capability gating)
    │   └── data/           # apps, users, reviews, reports, ads, visitors,
    │                       # analytics, audit, settings (sanitized samples)
    ├── state/              # auth.tsx (session in sessionStorage only),
    │                       # toast.tsx
    ├── components/
    │   ├── ui/             # Button, Card, Field, Table, Modal, States
    │   ├── charts/         # Charts.tsx (hand-rolled SVG BarChart/LineChart)
    │   └── layout/         # Sidebar, TopBar, Layout
    └── features/           # one directory per section; each page + local
        ├── auth/           # LoginPage, TotpPage (+ test-utils)
        ├── overview/       # DashboardPage, StatCards, TrafficSection,
        │                   # AdStatsSection, RecentActivity, QuickLinks,
        │                   # useSection, SectionCard
        ├── apps/           # AppsListPage, AppDetailPage, AppFormPage,
        │                   # DeleteAppDialog, AppBits
        ├── users/          # UsersListPage, UserDetailPage, CreateUserPage
        ├── reviews/        # ReviewsPage
        ├── reports/        # ReportsPage, ReportDetailPage
        ├── ads/            # AdsPage, AdFormPage
        ├── visitors/       # VisitorsPage, VisitorDetailPage
        ├── analytics/      # AnalyticsPage
        ├── audit/          # AuditPage
        ├── settings/       # SettingsPage
        ├── security/       # SecurityPage, EnrollmentCard,
        │                   # RegenerateRecoveryCard, CredentialsCard,
        │                   # RecoveryCodesModal, copy.ts
        ├── profile/        # ProfilePage
        ├── logout/         # LogoutPage
        └── common/         # test-utils.tsx (shared test helpers)
```

98 source files (`.ts`/`.tsx`), 24 test files, 140 tests. No `node_modules`,
`.git`, or caches are shipped in the ZIP.

## C. Feature completion matrix

| # | Section | Route | Status | Ops wired |
|---|---------|-------|--------|-----------|
| 1 | Overview | `/overview` | Done | G1, G6g, G10, G9a; 60 s visible polling; 7/30/90-day presets |
| 2 | Applications | `/apps`, `/apps/new`, `/apps/:key`, `/apps/:key/edit` | Done | G2a–f (list/search/filter/sort/paginate, detail, create, edit, publish/feature, typed-confirm delete) |
| 3 | Users | `/users`, `/users/new`, `/users/:key` | Done | G3a–f (masked list, unmasked detail, block/unblock, delete + deleteAuthUser choice, password reset, create) |
| 4 | Reviews | `/reviews` | Done | G4a list, G4b delete (200-item cap labelled; no approve/hide/reply — none exist) |
| 5 | Reports | `/reports`, `/reports/:key` | Done | G5a list, G5b detail (via list, no single GET), G5c status change |
| 6 | Advertisements | `/ads`, `/ads/new`, `/ads/:key/edit` | Done | G6a–g (list, create, edit, delete, enable/disable, max-per-slot, stats) |
| 7 | Visitors & Traffic | `/visitors`, `/visitors/:key` | Done | G8a–e (masked list/detail; unmasked + deletes capability-gated, 403 path labelled) |
| 8 | Analytics | `/analytics` | Done | G10, G6g, G2a (top apps) |
| 9 | Activity Logs | `/audit` | Done | G9a only — **G9b deliberately not wired** (append-only) |
| 10 | Store Settings | `/settings` | Done | G7a/G7b (websiteName ≤60 + logoUrl only), G6f (1–3), G7c legacy-APK cleanup, G11 export card |
| 11 | Admin Security | `/security` | Done | F5/F6 enrollment, F7 regeneration, G12 credentials (step-up), F8/bootstrap as shell-only help |
| 12 | Profile | `/profile` | Done | F3 session status, capabilities, refresh session |
| 13 | Logout | `/logout` | Done | F4 (revokeAllDevices default true) |
| — | Auth (public) | `/login`, `/login/totp` | Done | F1 challenge, F2 TOTP + recovery code, 429 lockout countdown, 403 enrollment-required panel |

**Acceptance criteria:** all 13 sections implemented with real functionality;
no placeholder pages, dead buttons, or fake controls (the temporary
`PlaceholderPage` used during the scaffold was deleted — no route references
it); every module has loading/data/empty/error/retry states; mock and real
API clients are strictly separated; no invented endpoints or fields.

## D. Build / test results (coordinator-verified, 2026-12-07)

| Check | Result |
|---|---|
| `npm run typecheck` (`tsc -b --noEmit`) | Clean, 0 errors |
| `npm run lint` (`eslint .`) | Clean, 0 errors |
| `npm test` (Vitest) | **140/140 pass, 24 files** — smoke 6, apps 27, dashboard 13, users/reviews/reports 30, auth/security/profile/logout 36, ads/visitors/analytics/settings/audit 28 |
| `npm run build` | Succeeds — `dist/index.html` 0.60 kB, JS 555.31 kB (gzip 164.82 kB), CSS 17.63 kB; one Vite warning only: single chunk >500 kB (no code-splitting yet — polish item, §G) |
| Serve smoke (`vite preview`, curl) | index 200, JS bundle 200 |
| Secrets / Firebase / production-call audit (grep) | No Firebase SDK/config/RTDB access; no `fetch` outside `src/api/client.ts`; no secret values (only env-var *names* in help text); mock credential is a documented local-only value |

Test-environment notes (for future runs): use `MemoryRouter` + `Routes` in
tests — `createMemoryRouter` throws a jsdom/undici `AbortSignal` error; the
`exact` option is not valid in this Testing Library version; do not run with
`--poolOptions.forks.singleFork` (shared worker state fails 27 tests). The
default `npm test` is the correct verification path.

## E. Preview instructions (no screenshots — see note)

No browser is available on this VM (no Chromium/Playwright), so no
screenshots were rendered and no live responsive render was performed.
Responsive behaviour was verified by CSS audit: breakpoints at 1100 / 900 /
700 / 400 px (sidebar collapses to an overlay drawer ≤900 px, stat grids
collapse 4→2→1, tables scroll horizontally via `overflow-x: auto`, all flex
containers use `min-width: 0` / `flex-wrap: wrap`). **Before Sayem accepts
the panel, the 1440 / 820 / 360 / 320 px widths should be opened in a real
browser and checked for horizontal overflow** — the CSS is built for it, but
it has not been eyeballed.

To preview locally:

```
cd admin-panel
npm install
npm run dev          # then open http://localhost:5173
# or: npm run build && npm run preview   # serves the production build
```

Mock login (labelled mock-only in the UI; **not** a production credential):
identifier `admin1` (or `md0331400@gmail.com` / `@sayem0866`), password
`admin123`, then any 6-digit TOTP except `000000`. Recovery codes
`MOCK-RC01` … `MOCK-RC10`.

## F. Backend integration readiness

- **Ready:** the typed live client (`src/api/client.ts` + `LiveAdminApi`) is
  implemented for all 76 ops; switching is one env change
  (`VITE_API_MODE=live`, `VITE_API_BASE_URL=https://apiamisayem.vercel.app`)
  plus a real session. Error envelope, 401/403/422/429 handling, 30 s
  timeout, idempotency headers, and request IDs are already wired.
- **Blockers before production use (not frontend work):**
  1. Backend CORS does **not** allow `sayemadmin.vercel.app` (live-verified
     2026-12-07) — `ALLOWED_ORIGINS` must be updated and the backend
     redeployed before the panel can connect.
  2. The backend redeploy for the new `ADMIN_EMAIL` / `ADMIN_USERNAME` is
     still pending; until then the live deployment uses the old values.
  3. The TOTP bootstrap has **never** been run against production — no admin
     is TOTP-enrolled, so no real admin login works yet (Sayem runs it on
     his own PC: `node tools/admin-totp-bootstrap.mjs --admin-key admin1`).
  4. Backend defects the panel already labels/workarounds: M-2 dead
     `published`/`blocked` filters (client-side), M-3 broken pagination on
     G4a/G6a (200-item cap), M-4 no custom date ranges, M-5 dead
     `recoveryCode` field on F7, M-7/M-8/M-9 (see `docs/api-matrix.md`).
  5. Missing backend capabilities the panel needs later: session refresh,
     APK/file upload, admin/role management, single review/report detail,
     review stats, user profile edits, `apkDownloadLink` setter, pagination
     beyond 200 (full list in `docs/api-matrix.md` §"Missing endpoints").
- **Do not claim production readiness.** The panel is not production-ready
  until the critical backend findings (§H) are fixed and verified.

## G. Known limitations

1. **Mock-only verification of the enrollment flow:** F5→F6 enrollment is
   unreachable through the real mock auth flow (the mock adapter only ever
   issues `active` sessions; login is blocked when `totpEnrolled=false`). The
   flow is built per plan and tested with a stubbed auth context; it can only
   be verified end-to-end against live (or the mock needs a pending-session
   control).
2. **Contract vs brief conflicts (contract followed, documented in code and
   `docs/api-matrix.md`):** G1 has no average rating or open-report count
   (rating derived from G2a aggregates — only Kotha Bolbo is rated, 3.3 from
   3 reviews; open reports from G5a); G10 has no daily series (per-day chart
   uses G6g daily impressions); G6g has no clicks/CTR (shown as unavailable,
   never invented); G3e returns a reset email/link, never a temporary
   password; G3f has no password field (backend creates a random password,
   never returned); there is no single-report GET and no single-ad GET
   (detail pages load the list and find the row); G7c is a delete-only
   cleanup, not a settings-read variant; G8a has no slot filter.
3. **Mock adapter ignores the `range` param** (always returns the 30-day
   traffic / 7-day ad-stats sample); the UI shows an InfoNote when the
   returned range differs from the selection.
4. **Masked G3a list defeats client-side duplicate-email checks** (emails are
   masked); the real guard is the server 409, surfaced as a field error.
5. **Shared `LineChart` assumes date labels** (`label.slice(5)`) — fine for
   the dated G6g series; a by-source line chart needs a label-format prop in
   `src/components/charts/Charts.tsx` (shared change, not made).
6. **Single 555 kB JS chunk** triggers Vite's chunk-size warning; route-level
   `lazy()` code-splitting is a polish item.
7. **Responsive check is a CSS audit, not a live render** (§E) — real-browser
   check at 1440/820/360/320 px is still open.
8. **Empty states for dashboard stats/traffic sections exist but are only
   partly test-covered** (no mock "empty dataset" control in the adapter).
9. The old live panel at `sayemadmin.vercel.app` is still live and the old
   customer-site `admin/index.html` still exists — both retirements need
   Sayem's explicit approval at that step (plan §12); nothing was deleted in
   this phase.

## H. Next-phase security-fix plan (Phase 10 — NOT authorized)

Phase 10 needs its own "Coding start" from Sayem. Recommended order, from
the full ecosystem audit (2026-12-07) and plan §11:

1. **C-1 (critical, first):** B1 signup account takeover — `POST /v1/auth/signup`
   mints a customToken for an existing Auth user without verifying the
   password. Fix before anything else; re-test signup + login after.
2. **H-1:** REST-transaction CAS broken (downloads/analytics integrity).
3. **H-2:** step-up unenforced for F5/G12 (the panel already sends the
   step-up code; the backend must enforce it).
4. **H-3:** F6 rate limit never enforced.
5. **H-4:** backend source publicly served (`/lib/*.js` 200).
6. **H-5:** no email verification.
7. **R-02:** plaintext passwords present (purge after migration + backup +
   admin mapping); **R-04:** `TOTP_MASTER_KEY` loss destroys all
   enrollments (backup/rotation plan); **R-05:** proposed rules downloads
   open-write re-opens inflation; **R-01/R-03:** verified backup exists
   (2026-12-07), but G11 export is not a restore point.
8. **Operational prerequisites (Sayem):** backend redeploy with the new
   `ADMIN_EMAIL`/`ADMIN_USERNAME`; run the TOTP bootstrap on his PC and save
   the 10 recovery codes; credential seed; locked RTDB rules (needs the
   site.je decision — locked rules break the old site's login/signup/
   ad-impressions/analytics); `ALLOWED_ORIGINS` update for
   `sayemadmin.vercel.app`; PAT rotation.
9. **Then:** staging integration of this panel against the fixed backend,
   then production only after Sayem's explicit approval.

---

*End of report. Phases 1–9 complete; Phase 10 not started.*
