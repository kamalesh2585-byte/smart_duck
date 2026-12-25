import type {
  AnalyticsReport,
  Booking,
  DailyAvailability,
  OverviewMetrics,
  Paginated,
  QueueEntry,
  QueuePosition,
  TokenResponse,
  User,
} from '../types'

export const adminUser: User = {
  id: 1,
  email: 'admin@warehouse.demo',
  full_name: 'Alex Morgan',
  phone: '555-0100',
  role: 'admin',
  is_active: true,
  last_login_at: '2026-12-26T10:00:00Z',
  warehouse_id: null,
  license_number: null,
}

export const staffUser: User = {
  ...adminUser,
  id: 2,
  email: 'staff1@warehouse.demo',
  full_name: 'Sam Rivera',
  role: 'staff',
  warehouse_id: 1,
}

export const driverUser: User = {
  ...adminUser,
  id: 3,
  email: 'driver1@warehouse.demo',
  full_name: 'Jordan Lee',
  role: 'driver',
  warehouse_id: null,
  license_number: 'DL-1001',
}

export function tokenResponse(user: User): TokenResponse {
  return {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    user,
  }
}

export const warehouse = {
  id: 1,
  name: 'Northgate Distribution Center',
  code: 'NGD-01',
  address: '100 Dock Road',
  timezone: 'America/New_York',
  opening_time: '06:00:00',
  closing_time: '22:00:00',
  operating_days: [0, 1, 2, 3, 4, 5, 6],
  is_active: true,
  created_at: '2026-12-01T00:00:00Z',
  slot_configuration: {
    id: 1,
    warehouse_id: 1,
    slot_duration_minutes: 60,
    default_capacity: 3,
    advance_booking_days: 14,
    default_loading_minutes: 45,
    default_unloading_minutes: 40,
    priority_rules: {},
  },
}

export const trucks = [
  {
    id: 10,
    driver_id: 3,
    registration_number: 'TRK-1001',
    truck_type: 'Box Truck',
    capacity_kg: 12000,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 11,
    driver_id: 3,
    registration_number: 'TRK-1002',
    truck_type: 'Reefer',
    capacity_kg: 18000,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
]

export const availability: DailyAvailability[] = [
  {
    date: '2026-12-27',
    is_operating_day: true,
    slots: [
      {
        id: 101,
        warehouse_id: 1,
        slot_date: '2026-12-27',
        start_time: '08:00:00',
        end_time: '09:00:00',
        capacity: 3,
        booked_count: 1,
        available_count: 2,
        is_active: true,
      },
      {
        id: 102,
        warehouse_id: 1,
        slot_date: '2026-12-27',
        start_time: '09:00:00',
        end_time: '10:00:00',
        capacity: 3,
        booked_count: 3,
        available_count: 0,
        is_active: true,
      },
    ],
  },
]

export const booking: Booking = {
  id: 55,
  reference: 'SW-20261227-0055',
  driver_id: 3,
  driver_name: 'Jordan Lee',
  driver_email: 'driver1@warehouse.demo',
  truck_id: 10,
  truck_registration: 'TRK-1001',
  truck_type: 'Box Truck',
  truck_capacity_kg: 12000,
  warehouse_id: 1,
  warehouse_name: 'Northgate Distribution Center',
  time_slot_id: 101,
  slot_date: '2026-12-27',
  slot_start_time: '08:00:00',
  slot_end_time: '09:00:00',
  operation_type: 'unloading',
  goods_description: 'Palletised goods',
  status: 'confirmed',
  priority: 0,
  has_qr: true,
  checked_in_at: null,
  completed_at: null,
  cancelled_at: null,
  cancellation_reason: null,
  notes: null,
  dock_number: null,
  dock_id: null,
  queue_position: null,
  estimated_wait_minutes: null,
  created_at: '2026-12-26T10:00:00Z',
  updated_at: '2026-12-26T10:00:00Z',
}

export const queueEntry: QueueEntry = {
  id: 1,
  booking_id: 55,
  booking_reference: 'SW-20261227-0055',
  driver_name: 'Jordan Lee',
  truck_registration: 'TRK-1001',
  truck_type: 'Box Truck',
  truck_capacity_kg: 12000,
  warehouse_id: 1,
  operation_type: 'unloading',
  status: 'waiting',
  priority: 1,
  position: 1,
  joined_at: '2026-12-26T10:10:00Z',
  waited_minutes: 12,
  estimated_wait_minutes: 18,
  estimated_start_at: '2026-12-26T10:28:00Z',
  dock_number: null,
  scheduled_slot_start: '2026-12-26T10:00:00Z',
}

export const queuePosition: QueuePosition = {
  booking_reference: 'SW-20261227-0055',
  position: 1,
  trucks_ahead: 0,
  estimated_wait_minutes: 18,
  estimated_start_at: '2026-12-26T10:28:00Z',
  assigned_dock: null,
  status: 'waiting',
  last_updated: '2026-12-26T10:12:00Z',
}

export const overview: OverviewMetrics = {
  date: '2026-12-26',
  total_bookings_today: 14,
  confirmed_bookings: 5,
  waiting_trucks: 3,
  active_loading: 1,
  active_unloading: 2,
  completed_operations: 8,
  available_docks: 2,
  occupied_docks: 3,
  maintenance_docks: 0,
  delayed_trucks: 1,
}

export const analyticsReport: AnalyticsReport = {
  start_date: '2026-12-13',
  end_date: '2026-12-26',
  total_arrivals: 24,
  completed_operations: 20,
  cancelled_bookings: 2,
  no_show_bookings: 1,
  average_wait_minutes: 17.5,
  average_loading_minutes: 42,
  average_unloading_minutes: 38,
  daily_trends: [{ date: '2026-12-26', bookings: 14, completed: 8, cancelled: 1, no_show: 0 }],
  dock_utilization: [
    { dock_number: 'D-01', completed_operations: 4, busy_minutes: 180, utilization_percent: 62.5 },
  ],
}

export function paginated<T>(items: T[]): Paginated<T> {
  return { items, total: items.length, page: 1, page_size: 100, pages: 1 }
}

export interface MockRoute {
  match: (path: string, init?: RequestInit) => boolean
  body: unknown | ((path: string, init?: RequestInit) => unknown)
  status?: number
}

export function installFetch(routes: MockRoute[]) {
  const calls: { path: string; init?: RequestInit }[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    const path = url.startsWith('http') ? new URL(url).pathname + new URL(url).search : url
    calls.push({ path, init })
    const route = routes.find((item) => item.match(path, init))
    if (!route) {
      return new Response(JSON.stringify({ error: { message: `Unhandled mock: ${path}` } }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    const body = typeof route.body === 'function' ? route.body(path, init) : route.body
    return new Response(JSON.stringify(body), {
      status: route.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}
