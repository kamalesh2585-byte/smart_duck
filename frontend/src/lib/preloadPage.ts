// Start route downloads on navigation intent without loading every page at startup.
const pages: Record<string, () => Promise<unknown>> = {
  '/admin': () => import('../pages/admin/AdminDashboard'),
  '/admin/bookings': () => import('../pages/admin/AdminBookingsPage'),
  '/admin/docks': () => import('../pages/admin/AdminDocksPage'),
  '/admin/queue': () => import('../pages/staff/StaffQueuePage'),
  '/admin/verify': () => import('../pages/staff/QRVerifyPage'),
  '/admin/analytics': () => import('../pages/admin/AdminAnalyticsPage'),
  '/admin/users': () => import('../pages/admin/AdminUsersPage'),
  '/admin/audit': () => import('../pages/admin/AdminAuditLogsPage'),
  '/admin/settings': () => import('../pages/admin/AdminSettingsPage'),
  '/staff': () => import('../pages/staff/StaffDashboard'),
  '/staff/queue': () => import('../pages/staff/StaffQueuePage'),
  '/staff/docks': () => import('../pages/staff/StaffDockBoard'),
  '/staff/verify': () => import('../pages/staff/QRVerifyPage'),
  '/driver': () => import('../pages/driver/DriverDashboard'),
  '/driver/bookings': () => import('../pages/driver/DriverBookingsPage'),
  '/driver/book': () => import('../pages/driver/NewBookingPage'),
  '/driver/queue': () => import('../pages/driver/DriverQueuePage'),
  '/driver/qr': () => import('../pages/driver/DriverQRPage'),
}

export function preloadPage(path: string): void {
  void pages[path]?.().catch(() => {
    // Navigation will retry and display the usual loading state if offline.
  })
}
