import { useState } from 'react'
import { Outlet, useMatches } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { useToast } from '../../state/toast'
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react'

/** Toasts rendered from the ToastProvider (aria-live polite). */
function Toasts() {
  const { toasts, dismissToast } = useToast()
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`} role="status">
          {t.kind === 'success' && <CheckCircle2 size={16} aria-hidden="true" />}
          {t.kind === 'error' && <XCircle size={16} aria-hidden="true" />}
          {t.kind === 'warning' && <TriangleAlert size={16} aria-hidden="true" />}
          {t.kind === 'info' && <Info size={16} aria-hidden="true" />}
          <span>{t.message}</span>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}

interface RouteHandle {
  title?: string
  breadcrumb?: string
}

/** App shell: sidebar + topbar + main content + toasts.
 *  The page title comes from the deepest matched route's handle. */
export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const matches = useMatches()
  const leaf = [...matches].reverse().find((m) => (m.handle as RouteHandle | undefined)?.title)
  const handle = (leaf?.handle ?? {}) as RouteHandle
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-shell__main">
        <TopBar
          title={handle.title ?? 'Admin Panel'}
          breadcrumb={handle.breadcrumb}
          onMenu={() => setSidebarOpen(true)}
        />
        <main id="main-content" className="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <Toasts />
    </div>
  )
}
