import { render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { ReactElement } from 'react'
import { config } from '../../config'
import { mockApi } from '../../mock/adapter'
import { AuthProvider } from '../../state/auth'
import { ToastProvider, useToast } from '../../state/toast'

/** Test-only helpers for the auth/security/profile/logout modules.
 *  The mock adapter is a singleton: every test resets it (latency 0) and
 *  clears sessionStorage so tests never leak sessions into each other. */

export function resetMock() {
  mockApi.controls.reset()
  mockApi.controls.setLatency(0)
  sessionStorage.clear()
}

/** Log in through the mock adapter directly and store the session token,
 *  so AuthProvider mounts already-authenticated (real F1 → F2 flow). */
export async function seedSession(): Promise<void> {
  const challenge = await mockApi.login('admin1', 'admin123')
  const session = await mockApi.verifyTotp(challenge.challengeToken, '123456')
  sessionStorage.setItem(config.sessionStorageKey, session.sessionToken)
}

/** Create an F1 challenge through the mock adapter and store it, so
 *  AuthProvider mounts in the `challenge` state for the TOTP page. */
export async function seedChallenge(): Promise<void> {
  const challenge = await mockApi.login('admin1', 'admin123')
  sessionStorage.setItem(
    config.challengeStorageKey,
    JSON.stringify({
      token: challenge.challengeToken,
      expiresAt: Date.now() + challenge.expiresIn * 1000,
    }),
  )
}

/** Minimal toast renderer (mirrors Layout's <Toasts/>) so tests can assert
 *  on toast text for pages rendered outside the app shell. */
export function TestToasts() {
  const { toasts } = useToast()
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`} role="status">
          {t.message}
        </div>
      ))}
    </div>
  )
}

interface RenderPageOptions {
  /** Extra routes the page may navigate to (stubs are fine). */
  extraRoutes?: { path: string; element: ReactElement }[]
  initialEntries?: string[]
}

/** Render a page inside ToastProvider + AuthProvider + a memory router.
 *  MemoryRouter (not the data router) is used deliberately: react-router's
 *  data router builds a `Request` on every navigation, and jsdom's
 *  AbortSignal is not an instance of Node's undici AbortSignal, so
 *  createMemoryRouter navigations throw in tests. MemoryRouter navigates
 *  without that machinery and the pages under test behave identically. */
export function renderPage(
  ui: ReactElement,
  path: string,
  options: RenderPageOptions = {},
): RenderResult {
  return render(
    <ToastProvider>
      <AuthProvider>
        <TestToasts />
        <MemoryRouter initialEntries={options.initialEntries ?? [path]}>
          <Routes>
            <Route path={path} element={ui} />
            {(options.extraRoutes ?? []).map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
            <Route path="*" element={<div>Not found</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ToastProvider>,
  )
}
