# Mock mode

Mock mode is a first-class, clearly-labelled development mode — not a demo that
pretends to be production. It exists so the whole panel (including auth,
destructive-action dialogs, capability gating, and error states) can be built
and tested without a backend, a Firebase project, or any production data.

## How it works

`src/api/index.ts` selects the implementation by `VITE_API_MODE`:

- `mock` (default) → `src/mock/adapter.ts` (`MockAdminApi`)
- `live` → `src/api/admin.ts` (`LiveAdminApi`, real `fetch` calls)

Both implement the **exact same typed interface** (`AdminApi`), so swapping
modes never rewrites UI code. Mock data lives only in `src/mock/data/` and is
never imported by the real client. The mock adapter never touches the network,
Firebase, or production data — all state is in-memory and resets on reload
(or via `mockApi.controls.reset()`).

Every page shows a persistent **"Mock data"** badge while in mock mode, and
counts are the sample counts, labelled as such. Mock data is never presented as
production statistics.

## Mock data

Realistic datasets taken from the verified 2026-12-07 Firebase Console backup:

| Dataset | Contents |
|---|---|
| Apps (11) | Real names/categories/download counts — Kotha Bolbo 248 down to Torch Light 2; total 396 |
| Users (18) | Masked in list responses, as the backend does |
| Reviews | Incl. Kotha Bolbo's 5★/4★/1★ set |
| Reports (6) | `auto_review` reports |
| Ads (2) | effectivecpmnetwork social-bar ads |
| Visitors (6) | Masked visitor records (legacy/frozen node) |
| Analytics | Deterministic 30-day traffic/download series (seeded, not random) |
| Audit | Merged auditLog + adminActivity, incl. the 12 `admin.access.denied` / `rate-limit-store-unavailable` entries |
| Settings | `websiteName: Sayem WebStore`, `adsMaxPerSlot: 2`, no `apkDownloadLink` |

## Mock adapter behaviour

- **Latency:** 400 ms per call by default, so skeletons actually render.
  Tests set it to 0 via `mockApi.controls.setLatency(0)`.
- **Defects mirrored:** the adapter reproduces the backend's documented defects
  so the UI is built for the real backend, not an ideal one:
  - G2a `published` and G3a `blocked` filters are dead (M-2) — the UI filters
    client-side and labels it.
  - G4a/G6a pagination is broken (M-3) — `nextCursor` is always null, 200-item
    cap; the UI paginates client-side and labels the cap.
- **Capability gating:** the mock session carries the default capability set
  (`apps:*`, `users:*`, `ads:*`, `settings:*`, `reports:*`, `analytics:read`,
  `audit:read`, `export:read`). Calls needing `analytics:write` (visitor
  deletes) or `analytics:read-unmasked` (unmasked visitor/export reads) answer
  **403 `missing-capability`**, exactly like the backend. The UI disables
  those controls with an explanation instead of hiding them.
- **Sessions:** mock sessions live in memory for 1 h (same TTL as real
  sessions); the token is stored in `sessionStorage` under the same key as live
  mode.
- **Audit:** mutations append entries to the mock audit log, so the Activity
  Logs page reflects actions taken in mock mode.
- **Destructive actions:** the full confirm dialog is shown, then the change
  applies to the local mock state only. Nothing is ever claimed to have changed
  in production.
- **Error injection (dev only):** `mockApi.controls.failNext(status, code)`
  makes the next call fail with that status — used by tests to exercise error
  states. `setTotpEnrolled(false)` simulates the "no admin enrolled" state
  (F1 → 403 `totp-enrollment-required`).

## Mock auth

Mock mode has a real local login flow (F1 → F2), with a **local-only
credential — not a production secret**:

- **Identifier:** `admin1`, `md0331400@gmail.com`, or `@sayem0866`
- **Password:** `admin123`
- **TOTP code:** any 6 digits except `000000` (which is rejected, like a wrong
  code). 5 wrong codes burn the challenge, as in the contract.
- **Recovery codes:** `MOCK-RC01-AAAA` … `MOCK-RC10-JJJJ`
  (`MOCK_RECOVERY_CODES` in `src/mock/adapter.ts`). A recovery-code login sets
  `reEnrollmentRequired`, as in the contract.

There is no "skip login" path in any mode: mock mode uses a mock session that
is clearly labelled mock, never a real bypass.

## Switching to live mode

```bash
# .env
VITE_API_BASE_URL=https://apiamisayem.vercel.app
VITE_API_MODE=live
```

Before live mode works:

1. The backend's `ALLOWED_ORIGINS` must include this origin exactly
   (`https://sayemadmin.vercel.app` for production,
   `http://localhost:5173` for local dev) and the backend must be redeployed —
   unlisted origins get no `Access-Control-Allow-Origin` header and the browser
   blocks the calls.
2. The backend must be fully configured (all 13 required env vars; any missing
   var = cold-start failure, all requests 503).
3. A real admin must be TOTP-enrolled: run the bootstrap script
   (`tools/admin-totp-bootstrap.mjs`) on a machine holding the Admin SDK
   credential, then complete F1 → F2 and store the 10 recovery codes offline.
4. **Do not use live mode against production** until the Phase 10 backend
   security fixes have landed, staging integration has passed, and Sayem has
   explicitly approved the production step (see `README.md` — Deployment
   gates).

Live mode keeps the same UI, validation, and capability gating — the only
difference is that calls go to the real backend and mutations are real.
