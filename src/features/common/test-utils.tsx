// Shared test helper for the Phase 7–8 feature tests (mock mode only).
// Logs a mock admin in (mockApi, latency 0) and renders a page inside the
// real AuthProvider / ToastProvider / MemoryRouter so capability gating and
// toasts behave exactly as they do in the app.

import { render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../../state/auth'
import { ToastProvider, useToast } from '../../state/toast'
import { storeToken } from '../../api/client'
import { mockApi } from '../../mock/adapter'

/** Minimal toast renderer for tests — the app renders toasts inside Layout,
 *  which the page tests do not mount. */
export function TestToasts() {
  const { toasts } = useToast()
  return (
    <div aria-live="polite">
      {toasts.map((t) => (
        <p key={t.id} role="status">
          {t.message}
        </p>
      ))}
    </div>
  )
}

/** Reset mock data, turn latency off, and store a real mock session token. */
export async function setupMockAuth(): Promise<void> {
  mockApi.controls.reset()
  mockApi.controls.setLatency(0)
  sessionStorage.clear()
  const challenge = await mockApi.login('admin1', 'admin123')
  const session = await mockApi.verifyTotp(challenge.challengeToken, '123456')
  storeToken(session.sessionToken)
}

export function teardownMockAuth(): void {
  mockApi.controls.reset()
  sessionStorage.clear()
}

export function renderPage(ui: ReactElement, initialEntries: string[] = ['/']): RenderResult {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          {ui}
          <TestToasts />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}
