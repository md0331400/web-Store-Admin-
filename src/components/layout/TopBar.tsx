import { useEffect, useState } from 'react'
import { Clock, LogOut, Menu } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { formatCountdown } from '../../lib/format'
import { isMockMode } from '../../api'
import { MockBadge } from '../ui/States'

/** Top navigation: menu button (mobile), page title + breadcrumb,
 *  session countdown, mock badge, admin chip, logout. */
export function TopBar({
  title,
  breadcrumb,
  onMenu,
}: {
  title: string
  breadcrumb?: string
  onMenu: () => void
}) {
  const { session, logout } = useAuth()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const remaining = session ? Math.max(0, Math.floor((session.sessionExpiresAt - now) / 1000)) : null
  const lowSession = remaining !== null && remaining <= 600

  return (
    <header className="topbar">
      <button type="button" className="topbar__menu" onClick={onMenu} aria-label="Open navigation">
        <Menu size={20} aria-hidden="true" />
      </button>
      <div className="topbar__title">
        <h1>{title}</h1>
        {breadcrumb && <span className="topbar__breadcrumb">{breadcrumb}</span>}
      </div>
      <div className="topbar__right">
        {isMockMode && <MockBadge />}
        {remaining !== null && (
          <span
            className={`session-badge ${lowSession ? 'session-badge--low' : ''}`}
            title={lowSession ? 'Session expires soon — sign in again when it ends.' : 'Time left in this session.'}
          >
            <Clock size={13} aria-hidden="true" />
            Session {formatCountdown(remaining)}
          </span>
        )}
        {session && (
          <span className="topbar__admin" title={`${session.username} (${session.adminKey})`}>
            <span className="topbar__avatar" aria-hidden="true">
              {session.username.replace('@', '').charAt(0).toUpperCase()}
            </span>
            <span className="topbar__admin-name">{session.username}</span>
          </span>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--sm topbar__logout"
          onClick={() => void logout()}
          aria-label="Log out"
        >
          <LogOut size={15} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  )
}
