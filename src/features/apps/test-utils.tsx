// Test helpers for the apps module: mock login (the mock adapter requires a
// session token in sessionStorage) + rendering the apps routes inside the
// real Auth/Toast providers. The mock adapter is a singleton — every test
// resets it via loginMock().

import { render, type RenderResult } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../../state/auth'
import { ToastProvider, useToast } from '../../state/toast'
import { storeToken } from '../../api/client'
import { mockApi } from '../../mock/adapter'
import { AppDetailPage } from './AppDetailPage'
import { AppFormPage } from './AppFormPage'
import { AppsListPage } from './AppsListPage'

/** Test-only toast renderer (the real <Toasts/> lives in Layout). */
function ToastProbe() {
  const { toasts } = useToast()
  return (
    <div aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} data-testid="toast" data-kind={t.kind}>
          {t.message}
        </div>
      ))}
    </div>
  )
}

/** Reset mock data, zero the latency, and store a valid mock session token. */
export async function loginMock(): Promise<void> {
  mockApi.controls.reset()
  mockApi.controls.setLatency(0)
  sessionStorage.clear()
  const challenge = await mockApi.login('admin1', 'admin123')
  const session = await mockApi.verifyTotp(challenge.challengeToken, '123456')
  storeToken(session.sessionToken)
}

export function renderAppsRoutes(initialEntry: string): RenderResult {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <AuthProvider>
          <ToastProbe />
          <Routes>
            <Route path="/apps" element={<AppsListPage />} />
            <Route path="/apps/new" element={<AppFormPage />} />
            <Route path="/apps/:key" element={<AppDetailPage />} />
            <Route path="/apps/:key/edit" element={<AppFormPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

/** Key of the Kotha Bolbo record in the mock dataset. */
export const KOTHA_BOLBO_KEY = '-OrhY9_4FA1ciHm-bruk'
