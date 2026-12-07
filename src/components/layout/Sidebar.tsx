import {
  Activity,
  BarChart3,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Star,
  User,
  Users,
  UsersRound,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../state/auth'

export interface NavItem {
  to: string
  label: string
  icon: React.ReactNode
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: <LayoutDashboard size={18} /> },
  { to: '/apps', label: 'Applications', icon: <Package size={18} /> },
  { to: '/users', label: 'Users', icon: <Users size={18} /> },
  { to: '/reviews', label: 'Reviews', icon: <Star size={18} /> },
  { to: '/reports', label: 'Reports', icon: <FileText size={18} /> },
  { to: '/ads', label: 'Advertisements', icon: <Megaphone size={18} /> },
  { to: '/visitors', label: 'Visitors & Traffic', icon: <UsersRound size={18} /> },
  { to: '/analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
  { to: '/audit', label: 'Activity Logs', icon: <ScrollText size={18} /> },
  { to: '/settings', label: 'Store Settings', icon: <Settings size={18} /> },
  { to: '/security', label: 'Admin Security', icon: <ShieldCheck size={18} /> },
  { to: '/profile', label: 'Profile', icon: <User size={18} /> },
]

/** Sidebar navigation (plan §6). The logout item is a route, not a button —
 *  /logout shows the F4 confirm dialog (revokes ALL sessions). */
export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { session } = useAuth()
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label="Main navigation">
        <div className="sidebar__brand">
          <span className="sidebar__logo" aria-hidden="true">
            S
          </span>
          <div>
            <div className="sidebar__brand-name">Sayem WebStore</div>
            <div className="sidebar__brand-sub">Admin Panel</div>
          </div>
        </div>
        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
              onClick={onClose}
            >
              <span className="sidebar__icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__footer">
          <NavLink to="/logout" className="sidebar__link sidebar__link--logout" onClick={onClose}>
            <span className="sidebar__icon" aria-hidden="true">
              <LogOut size={18} />
            </span>
            Logout
          </NavLink>
          {session && (
            <div className="sidebar__admin">
              <Activity size={13} aria-hidden="true" />
              <span>{session.username}</span>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
