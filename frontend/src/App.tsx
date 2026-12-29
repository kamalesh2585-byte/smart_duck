import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { RealtimeProvider } from './context/RealtimeContext'
import { ToastProvider } from './context/ToastContext'
import { AppShell } from './components/layout/AppShell'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { WorkspaceLoader } from './components/ui/WorkspaceLoader'
import type { Role } from './types'

const DriverDashboard = lazy(() =>
  import('./pages/driver/DriverDashboard').then((module) => ({ default: module.DriverDashboard })),
)
const DriverBookingsPage = lazy(() =>
  import('./pages/driver/DriverBookingsPage').then((module) => ({
    default: module.DriverBookingsPage,
  })),
)
const NewBookingPage = lazy(() =>
  import('./pages/driver/NewBookingPage').then((module) => ({ default: module.NewBookingPage })),
)
const DriverQueuePage = lazy(() =>
  import('./pages/driver/DriverQueuePage').then((module) => ({ default: module.DriverQueuePage })),
)
const DriverQRPage = lazy(() =>
  import('./pages/driver/DriverQRPage').then((module) => ({ default: module.DriverQRPage })),
)
const StaffDashboard = lazy(() =>
  import('./pages/staff/StaffDashboard').then((module) => ({ default: module.StaffDashboard })),
)
const StaffQueuePage = lazy(() =>
  import('./pages/staff/StaffQueuePage').then((module) => ({ default: module.StaffQueuePage })),
)
const DockBoard = lazy(() =>
  import('./pages/staff/StaffDockBoard').then((module) => ({ default: module.DockBoard })),
)
const QRVerifyPage = lazy(() =>
  import('./pages/staff/QRVerifyPage').then((module) => ({ default: module.QRVerifyPage })),
)
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((module) => ({ default: module.AdminDashboard })),
)
const AdminBookingsPage = lazy(() =>
  import('./pages/admin/AdminBookingsPage').then((module) => ({
    default: module.AdminBookingsPage,
  })),
)
const AdminDocksPage = lazy(() =>
  import('./pages/admin/AdminDocksPage').then((module) => ({ default: module.AdminDocksPage })),
)
const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((module) => ({
    default: module.AdminAnalyticsPage,
  })),
)
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((module) => ({ default: module.AdminUsersPage })),
)
const AdminAuditLogsPage = lazy(() =>
  import('./pages/admin/AdminAuditLogsPage').then((module) => ({
    default: module.AdminAuditLogsPage,
  })),
)
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((module) => ({
    default: module.AdminSettingsPage,
  })),
)

function RoleRoute({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <WorkspaceLoader role={role} fullScreen />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <Suspense fallback={<WorkspaceLoader role={role} />}>{children}</Suspense>
}

function AuthenticatedApp() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const section = location.pathname.split('/')[1]
  const role =
    section === 'admin' || section === 'staff' || section === 'driver' ? section : undefined
  if (loading) return <WorkspaceLoader role={role} fullScreen />
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  return (
    <RealtimeProvider>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<Navigate to={`/${user.role}`} replace />} />
          <Route
            path="driver"
            element={
              <RoleRoute role="driver">
                <DriverDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="driver/bookings"
            element={
              <RoleRoute role="driver">
                <DriverBookingsPage />
              </RoleRoute>
            }
          />
          <Route
            path="driver/book"
            element={
              <RoleRoute role="driver">
                <NewBookingPage />
              </RoleRoute>
            }
          />
          <Route
            path="driver/queue"
            element={
              <RoleRoute role="driver">
                <DriverQueuePage />
              </RoleRoute>
            }
          />
          <Route
            path="driver/qr"
            element={
              <RoleRoute role="driver">
                <DriverQRPage />
              </RoleRoute>
            }
          />

          <Route
            path="staff"
            element={
              <RoleRoute role="staff">
                <StaffDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="staff/queue"
            element={
              <RoleRoute role="staff">
                <StaffQueuePage />
              </RoleRoute>
            }
          />
          <Route
            path="staff/docks"
            element={
              <RoleRoute role="staff">
                <DockBoard />
              </RoleRoute>
            }
          />
          <Route
            path="staff/verify"
            element={
              <RoleRoute role="staff">
                <QRVerifyPage />
              </RoleRoute>
            }
          />

          <Route
            path="admin"
            element={
              <RoleRoute role="admin">
                <AdminDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="admin/bookings"
            element={
              <RoleRoute role="admin">
                <AdminBookingsPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/docks"
            element={
              <RoleRoute role="admin">
                <AdminDocksPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/queue"
            element={
              <RoleRoute role="admin">
                <StaffQueuePage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/verify"
            element={
              <RoleRoute role="admin">
                <QRVerifyPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/analytics"
            element={
              <RoleRoute role="admin">
                <AdminAnalyticsPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/users"
            element={
              <RoleRoute role="admin">
                <AdminUsersPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/audit"
            element={
              <RoleRoute role="admin">
                <AdminAuditLogsPage />
              </RoleRoute>
            }
          />
          <Route
            path="admin/settings"
            element={
              <RoleRoute role="admin">
                <AdminSettingsPage />
              </RoleRoute>
            }
          />

          <Route path="*" element={<Navigate to={`/${user.role}`} replace />} />
        </Route>
      </Routes>
    </RealtimeProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
