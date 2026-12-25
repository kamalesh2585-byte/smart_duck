import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { RealtimeProvider } from './context/RealtimeContext'
import { ToastProvider } from './context/ToastContext'
import { AppShell } from './components/layout/AppShell'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DriverDashboard } from './pages/driver/DriverDashboard'
import { DriverBookingsPage } from './pages/driver/DriverBookingsPage'
import { NewBookingPage } from './pages/driver/NewBookingPage'
import { DriverQueuePage } from './pages/driver/DriverQueuePage'
import { DriverQRPage } from './pages/driver/DriverQRPage'
import { StaffDashboard } from './pages/staff/StaffDashboard'
import { StaffQueuePage } from './pages/staff/StaffQueuePage'
import { DockBoard } from './pages/staff/StaffDockBoard'
import { QRVerifyPage } from './pages/staff/QRVerifyPage'
import { AdminDashboard } from './pages/admin/AdminDashboard'
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage'
import { AdminDocksPage } from './pages/admin/AdminDocksPage'
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage'
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage'
import { Spinner } from './components/ui'
import type { Role } from './types'

function RoleRoute({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner label="Loading session" />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <>{children}</>
}

function AuthenticatedApp() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner label="Loading session" />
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
