# Sayem WebStore — Separate Admin Panel

A standalone admin frontend for Sayem WebStore. It talks **only** to the central
backend API (`https://apiamisayem.vercel.app` by default) — it never accesses
Firebase RTDB directly, and it contains no Firebase SDK, no service credentials,
and no secrets.

- **Stack:** Vite 6 + React 19 + TypeScript 5, React Router 7, Vitest + React
  Testing Library, `lucide-react` icons, hand-rolled CSS and SVG charts.
- **Live site:** `https://sayemadmin.vercel.app` (Vercel project `web-store-admin`,
  static `dist/` output).
- **Backend repo:** `md0331400/api.amisayem` · **Customer site:**
  `md0331400/Sayem-WebStore` · **Plan:**
  `webstore-admin-panel-plan.md` (Phases 1–9; Phase 10 is a separate track).

## Setup

Requires **Node 24** (Vite 6 needs Node 18+; the backend requires Node ≥ 20,
so the same Node works).

```bash
npm install
npm run dev      # Vite dev server, http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server (port 5173) |
| `npm run build` | Typecheck + `vite build` → static `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Vitest test suite |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |

## Mock mode vs live mode

The panel runs in **mock mode by default** (`VITE_API_MODE=mock`). In mock mode
every API call is served from an in-memory adapter with realistic sample data
from the verified 2026-12-07 backup (11 apps, 396 downloads, 18 users, …) — no
network calls, no production data touched. A persistent **"Mock data"** badge is
shown while mock mode is active.

```bash
# .env (see .env.example — placeholders only, never real secrets)
VITE_API_BASE_URL=https://apiamisayem.vercel.app
VITE_API_MODE=mock   # mock (default) or live
```

To switch to **live mode** (`VITE_API_MODE=live`):

1. The backend must allowlist this origin in `ALLOWED_ORIGINS`
   (`https://sayemadmin.vercel.app`, plus `http://localhost:5173` for local dev)
   and be redeployed — otherwise the browser blocks every call (CORS).
2. A real admin must be enrolled first: the TOTP bootstrap script must have been
   run on a machine holding the Admin SDK credential, and the first admin must
   have completed F1 → F2. Until then, live login answers
   `403 totp-enrollment-required`.
3. Never point live mode at the production backend until the backend security
   fixes (Phase 10: C-1 account takeover first, then H-1/H-2/H-3, M-2–M-5, …)
   are landed and staging integration has passed — see the deployment gates
   below.

Full detail: [`docs/mock-mode.md`](docs/mock-mode.md). Endpoint coverage:
[`docs/api-matrix.md`](docs/api-matrix.md).

## Mock login (LOCAL MOCK credential — not a production secret)

Mock mode has a local-only login so the whole flow can be exercised without a
backend. These values work **only** against the mock adapter on this machine;
they are not valid anywhere else and must never be treated as real credentials.

- **Identifier:** `admin1` (or `md0331400@gmail.com` or `@sayem0866`)
- **Password:** `admin123`
- **TOTP code:** any 6 digits except `000000`
- **Recovery codes:** `MOCK-RC01-AAAA` … `MOCK-RC10-JJJJ`
  (full list in `src/mock/adapter.ts`, `MOCK_RECOVERY_CODES`)

## What the panel can do

13 sections: Overview, Applications, Users, Reviews, Reports, Advertisements,
Visitors & Traffic, Analytics, Activity Logs, Store Settings, Admin Security,
Profile, Logout. Every module has loading / data / empty / error / retry states,
form validation, confirmation dialogs for destructive actions, and toast
feedback.

Known backend limits are labelled in the UI instead of hidden:

- **M-3:** G4a/G6a pagination is broken (`nextCursor` always null, 200-item
  cap) — lists paginate client-side over the fetched page and say so.
- **M-2:** G2a `published` / G3a `blocked` filters are dead — filtered
  client-side and labelled.
- **M-4:** custom date ranges answer 422 — only preset ranges (7/30/90 days).
- **M-5:** F7's `recoveryCode` field is dead — recovery regeneration uses a fresh
  TOTP code only.
- **Capability gating:** visitor deletes need `analytics:write` and unmasked
  reads need `analytics:read-unmasked` — neither is in the default capability
  set, so those controls render disabled with an explanation, never hidden.
- **G9b is deliberately not wired:** the audit log is append-only; the API's
  delete clears only the legacy `adminActivity` node, never the true log.

## Deployment gates

**Do not deploy to production on a whim.** The frontend phase (Phases 1–9)
never touches production data, Firebase rules, Vercel env vars, or any
deployment. Production is considered only after, in order:

1. Backend security work (Phase 10, separate authorization + its own
   "Coding start"): C-1 fixed first, then H-1/H-2/H-3, M-2–M-5, M-7, M-8, M-9
   decision, M-11, M-12, H-4, H-5, plus CORS for `sayemadmin.vercel.app`.
2. Staging integration against a staging backend + separate Firebase project
   passes (login → all 13 modules).
3. **Explicit approval from Sayem** for the production deploy.

The old live admin panel and the customer site's `admin/index.html` are retired
only after that, each with its own explicit approval at the step — nothing is
deleted during the frontend phase.

## Security boundaries

- **No Firebase in the frontend:** no Firebase SDK, no `firebaseConfig`, no
  `databaseURL`, no RTDB REST calls. Every data operation goes through the
  backend API (`src/api/`), and UI code never calls `fetch` directly.
- **No secrets in code:** no passwords, TOTP secrets, private keys,
  `SERVICE_API_TOKEN`, or env values in source. `.env.example` holds
  placeholders only.
- **Sessions:** the admin session token lives in `sessionStorage` only (never
  `localStorage`), 1 h TTL, no refresh token — expiry means signing in again
  (F1 → F2).
- **Ad code is never executed in the panel:** stored ad code is shown as
  escaped text in a code block only (contract §4 applies to the storefront
  renderer, not the panel).
- **Review text is rendered as escaped text**, never `innerHTML`.
- **Closed schemas:** the client sends exactly the documented fields; any extra
  field is a backend 422. No invented endpoints or fields.
