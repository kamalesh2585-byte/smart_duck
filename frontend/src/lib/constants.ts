import type { BookingStatus, DockStatus, OperationType, Role } from '../types'

export const DEMO_ACCOUNTS: { label: string; email: string; role: Role }[] = [
  { label: 'Administrator', email: 'admin@warehouse.demo', role: 'admin' },
  { label: 'Warehouse Staff', email: 'staff1@warehouse.demo', role: 'staff' },
  { label: 'Driver', email: 'driver1@warehouse.demo', role: 'driver' },
]

export const BOOKING_STATUSES: BookingStatus[] = [
  'confirmed',
  'arrived',
  'checked_in',
  'waiting',
  'dock_assigned',
  'in_progress',
  'completed',
  'cancelled',
  'no_show',
]

export const DOCK_STATUSES: DockStatus[] = [
  'available',
  'reserved',
  'occupied',
  'maintenance',
  'disabled',
]

export const OPERATION_TYPES: OperationType[] = ['loading', 'unloading']

export const TRUCK_TYPES = ['Box Truck', 'Reefer', 'Flatbed', 'Container', 'Van', 'Tanker']

export const NAV_ITEMS: Record<Role, { path: string; label: string; icon: string }[]> = {
  driver: [
    { path: '/driver', label: 'Overview', icon: 'LayoutDashboard' },
    { path: '/driver/bookings', label: 'My bookings', icon: 'CalendarDays' },
    { path: '/driver/book', label: 'Book a slot', icon: 'PlusCircle' },
    { path: '/driver/queue', label: 'Live queue', icon: 'ListOrdered' },
    { path: '/driver/qr', label: 'Check-in pass', icon: 'QrCode' },
  ],
  staff: [
    { path: '/staff', label: 'Operations', icon: 'LayoutDashboard' },
    { path: '/staff/queue', label: 'Live queue', icon: 'ListOrdered' },
    { path: '/staff/docks', label: 'Dock board', icon: 'Warehouse' },
    { path: '/staff/verify', label: 'QR check-in', icon: 'ScanLine' },
  ],
  admin: [
    { path: '/admin', label: 'Overview', icon: 'LayoutDashboard' },
    { path: '/admin/bookings', label: 'Bookings', icon: 'CalendarDays' },
    { path: '/admin/docks', label: 'Docks & slots', icon: 'Warehouse' },
    { path: '/admin/queue', label: 'Live queue', icon: 'ListOrdered' },
    { path: '/admin/verify', label: 'QR verification', icon: 'ScanLine' },
    { path: '/admin/analytics', label: 'Analytics', icon: 'BarChart3' },
    { path: '/admin/users', label: 'Users', icon: 'Users' },
    { path: '/admin/audit', label: 'Audit log', icon: 'ScrollText' },
    { path: '/admin/settings', label: 'Settings', icon: 'Settings' },
  ],
}
