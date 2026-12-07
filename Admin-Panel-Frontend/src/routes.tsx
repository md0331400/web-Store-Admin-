import { Navigate, createBrowserRouter } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { useAuth } from './state/auth'
import { Skeleton } from './components/ui/States'
import { LoginPage } from './features/auth/LoginPage'
import { TotpPage } from './features/auth/TotpPage'
import { DashboardPage } from './features/overview/DashboardPage'
import { AppsListPage } from './features/apps/AppsListPage'
import { AppDetailPage } from './features/apps/AppDetailPage'
import { AppFormPage } from './features/apps/AppFormPage'
import { UsersListPage } from './features/users/UsersListPage'
import { UserDetailPage } from './features/users/UserDetailPage'
import { CreateUserPage } from './features/users/CreateUserPage'
import { ReviewsPage } from './features/reviews/ReviewsPage'
import { ReportsPage } from './features/reports/ReportsPage'
import { ReportDetailPage } from './features/reports/ReportDetailPage'
import { AdsPage } from './features/ads/AdsPage'
import { AdFormPage } from './features/ads/AdFormPage'
import { VisitorsPage } from './features/visitors/VisitorsPage'
import { VisitorDetailPage } from './features/visitors/VisitorDetailPage'
import { AnalyticsPage } from './features/analytics/AnalyticsPage'
import { AuditPage } from './features/audit/AuditPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { SecurityPage } from './features/security/SecurityPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { LogoutPage } from './features/logout/LogoutPage'

/** Route guard: loading → skeleton; anonymous/challenge → /login. */
function ProtectedLayout() {
  const { status } = useAuth()
  if (status === 'loading') {
    return (
      <div className="page">
        <Skeleton lines={6} />
      </div>
    )
  }
  if (status !== 'authenticated') return <Navigate to="/login" replace />
  return <Layout />
}

function NotFoundPage() {
  return (
    <div className="page__header">
      <div>
        <h1>Page not found</h1>
        <p>The page you asked for does not exist in the Admin Panel.</p>
      </div>
    </div>
  )
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/login/totp', element: <TotpPage /> },
  {
    element: <ProtectedLayout />,
    children: [
      { path: '/', element: <Navigate to="/overview" replace /> },
      { path: '/overview', element: <DashboardPage />, handle: { title: 'Overview', breadcrumb: 'Dashboard' } },
      { path: '/apps', element: <AppsListPage />, handle: { title: 'Applications', breadcrumb: 'Applications' } },
      { path: '/apps/new', element: <AppFormPage />, handle: { title: 'New application', breadcrumb: 'Applications / New' } },
      { path: '/apps/:key', element: <AppDetailPage />, handle: { title: 'Application details', breadcrumb: 'Applications / Details' } },
      { path: '/apps/:key/edit', element: <AppFormPage />, handle: { title: 'Edit application', breadcrumb: 'Applications / Edit' } },
      { path: '/users', element: <UsersListPage />, handle: { title: 'Users', breadcrumb: 'Users' } },
      { path: '/users/new', element: <CreateUserPage />, handle: { title: 'Create user', breadcrumb: 'Users / New' } },
      { path: '/users/:key', element: <UserDetailPage />, handle: { title: 'User details', breadcrumb: 'Users / Details' } },
      { path: '/reviews', element: <ReviewsPage />, handle: { title: 'Reviews', breadcrumb: 'Reviews' } },
      { path: '/reports', element: <ReportsPage />, handle: { title: 'Reports', breadcrumb: 'Reports' } },
      { path: '/reports/:key', element: <ReportDetailPage />, handle: { title: 'Report details', breadcrumb: 'Reports / Details' } },
      { path: '/ads', element: <AdsPage />, handle: { title: 'Advertisements', breadcrumb: 'Advertisements' } },
      { path: '/ads/new', element: <AdFormPage />, handle: { title: 'New advertisement', breadcrumb: 'Advertisements / New' } },
      { path: '/ads/:key/edit', element: <AdFormPage />, handle: { title: 'Edit advertisement', breadcrumb: 'Advertisements / Edit' } },
      { path: '/visitors', element: <VisitorsPage />, handle: { title: 'Visitors & Traffic', breadcrumb: 'Visitors & Traffic' } },
      { path: '/visitors/:key', element: <VisitorDetailPage />, handle: { title: 'Visitor details', breadcrumb: 'Visitors / Details' } },
      { path: '/analytics', element: <AnalyticsPage />, handle: { title: 'Analytics', breadcrumb: 'Analytics' } },
      { path: '/audit', element: <AuditPage />, handle: { title: 'Activity Logs', breadcrumb: 'Activity Logs' } },
      { path: '/settings', element: <SettingsPage />, handle: { title: 'Store Settings', breadcrumb: 'Store Settings' } },
      { path: '/security', element: <SecurityPage />, handle: { title: 'Admin Security', breadcrumb: 'Admin Security' } },
      { path: '/profile', element: <ProfilePage />, handle: { title: 'Profile', breadcrumb: 'Profile' } },
      { path: '/logout', element: <LogoutPage />, handle: { title: 'Logout', breadcrumb: 'Logout' } },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
