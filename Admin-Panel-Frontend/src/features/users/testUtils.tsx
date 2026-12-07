// Shared test helpers for the users / reviews / reports modules.
// Logs the mock admin in (mockApi session) and renders a page inside the
// real AuthProvider + ToastProvider + MemoryRouter, so pages behave exactly
// as they do behind the ProtectedLayout.

import type { ReactElement } from 'react'
import { configure, render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../../state/auth'
import { ToastProvider, useToast } from '../../state/toast'
import { mockApi } from '../../mock/adapter'
import { clearStoredToken, storeToken } from '../../api/client'

// Generous async timeout: the mock adapter + jsdom run slowly when many
// test files share this VM's CPUs.
configure({ asyncUtilTimeout: 5000 })

/** Reset mock data, kill latency, and store a valid mock session token. */
export async function loginMockAdmin(): Promise<void> {
  mockApi.controls.reset()
  mockApi.controls.setLatency(0)
  const challenge = await mockApi.login('admin1', 'admin123')
  const session = await mockApi.verifyTotp(challenge.challengeToken, '123456')
  storeToken(session.sessionToken)
}

/** Clear the stored token between tests. */
export function logoutMockAdmin(): void {
  clearStoredToken()
  try {
    sessionStorage.clear()
  } catch {
    // jsdom always has sessionStorage; ignore if it ever does not.
  }
}

export function renderPage(ui: ReactElement, route = '/'): RenderResult {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <ToastProbe />
          {ui}
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

/** Renders pushed toasts as plain text — the real <Toasts /> lives in the
 *  app Layout, which tests do not mount. */
function ToastProbe() {
  const { toasts } = useToast()
  return (
    <div data-testid="toast-probe">
      {toasts.map((t) => (
        <div key={t.id} role="status">
          {t.message}
        </div>
      ))}
    </div>
  )
}
