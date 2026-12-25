export type Role = 'driver' | 'staff' | 'admin'

export interface User {
  id: number
  email: string
  full_name: string
  phone: string | null
  role: Role
  is_active: boolean
  last_login_at: string | null
  warehouse_id: number | null
  license_number: string | null
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  user: User
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export type OperationType = 'loading' | 'unloading'
export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'cancelled'
  | 'arrived'
  | 'checked_in'
  | 'waiting'
  | 'dock_assigned'
  | 'in_progress'
  | 'completed'
  | 'no_show'
export type DockStatus = 'available' | 'reserved' | 'occupied' | 'maintenance' | 'disabled'
export type QueueStatus =
  | 'not_arrived'
  | 'checked_in'
  | 'waiting'
  | 'dock_assigned'
  | 'loading'
  | 'unloading'
  | 'completed'
  | 'removed'
export type QRVerificationResult =
  'valid' | 'invalid' | 'duplicate' | 'expired' | 'cancelled' | 'wrong_time'

export interface Truck {
  id: number
  driver_id: number
  registration_number: string
  truck_type: string
  capacity_kg: number
  is_active: boolean
  created_at: string
}

export interface SlotConfiguration {
  id: number
  warehouse_id: number
  slot_duration_minutes: number
  default_capacity: number
  advance_booking_days: number
  default_loading_minutes: number
  default_unloading_minutes: number
  priority_rules: Record<string, unknown>
}

export interface Warehouse {
  id: number
  name: string
  code: string
  address: string
  timezone: string
  opening_time: string
  closing_time: string
  operating_days: number[]
  is_active: boolean
  created_at: string
  slot_configuration: SlotConfiguration | null
}

export interface TimeSlot {
  id: number
  warehouse_id: number
  slot_date: string
  start_time: string
  end_time: string
  capacity: number
  booked_count: number
  available_count: number
  is_active: boolean
}

export interface DailyAvailability {
  date: string
  is_operating_day: boolean
  slots: TimeSlot[]
}

export interface Booking {
  id: number
  reference: string
  driver_id: number
  driver_name: string
  driver_email: string
  truck_id: number
  truck_registration: string
  truck_type: string
  truck_capacity_kg: number
  warehouse_id: number
  warehouse_name: string
  time_slot_id: number
  slot_date: string
  slot_start_time: string
  slot_end_time: string
  operation_type: OperationType
  goods_description: string
  status: BookingStatus
  priority: number
  has_qr: boolean
  checked_in_at: string | null
  completed_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  notes: string | null
  dock_number: string | null
  dock_id: number | null
  queue_position: number | null
  estimated_wait_minutes: number | null
  created_at: string
  updated_at: string
}

export interface Dock {
  id: number
  warehouse_id: number
  dock_number: string
  dock_type: string
  supported_truck_types: string[]
  max_capacity_kg: number
  supports_loading: boolean
  supports_unloading: boolean
  status: DockStatus
  notes: string | null
  current_booking_reference: string | null
  current_truck_registration: string | null
  created_at: string
}

export interface DockAssignment {
  id: number
  booking_id: number
  booking_reference: string
  truck_registration: string
  dock_id: number
  dock_number: string
  warehouse_id: number
  status: string
  is_override: boolean
  assigned_at: string
  released_at: string | null
}

export interface DockMaintenance {
  id: number
  dock_id: number
  start_at: string
  end_at: string
  reason: string
  created_at: string
}

export interface QueueEntry {
  id: number
  booking_id: number
  booking_reference: string
  driver_name: string
  truck_registration: string
  truck_type: string
  truck_capacity_kg: number
  warehouse_id: number
  operation_type: OperationType
  status: QueueStatus
  priority: number
  position: number
  joined_at: string
  waited_minutes: number
  estimated_wait_minutes: number | null
  estimated_start_at: string | null
  dock_number: string | null
  scheduled_slot_start: string | null
}

export interface QueuePosition {
  booking_reference: string
  position: number
  trucks_ahead: number
  estimated_wait_minutes: number
  estimated_start_at: string | null
  assigned_dock: string | null
  status: QueueStatus
  last_updated: string
}

export interface QRCode {
  booking_reference: string
  token: string
  image_data_url: string
  generated_at: string
  valid_until: string | null
}

export interface QRVerifyResult {
  result: QRVerificationResult
  message: string
  booking_id: number | null
  booking_reference: string | null
  driver_name: string | null
  truck_registration: string | null
  truck_type: string | null
  warehouse_id: number | null
  warehouse_name: string | null
  operation_type: OperationType | null
  goods_description: string | null
  slot_date: string | null
  slot_start_time: string | null
  checked_in_at: string | null
}

export interface QRVerificationRecord {
  id: number
  booking_id: number | null
  booking_reference: string | null
  result: string
  detail: string | null
  scanned_by_name: string
  scanned_at: string
}

export interface Operation {
  id: number
  booking_id: number
  booking_reference: string
  truck_registration: string
  dock_id: number
  dock_number: string
  warehouse_id: number
  operation_type: OperationType
  status: 'not_started' | 'in_progress' | 'completed'
  started_at: string | null
  completed_at: string | null
  duration_minutes: number | null
  notes: string | null
}

export interface OverviewMetrics {
  date: string
  total_bookings_today: number
  confirmed_bookings: number
  waiting_trucks: number
  active_loading: number
  active_unloading: number
  completed_operations: number
  available_docks: number
  occupied_docks: number
  maintenance_docks: number
  delayed_trucks: number
}

export interface AnalyticsReport {
  start_date: string
  end_date: string
  total_arrivals: number
  completed_operations: number
  cancelled_bookings: number
  no_show_bookings: number
  average_wait_minutes: number
  average_loading_minutes: number
  average_unloading_minutes: number
  daily_trends: {
    date: string
    bookings: number
    completed: number
    cancelled: number
    no_show: number
  }[]
  dock_utilization: {
    dock_number: string
    completed_operations: number
    busy_minutes: number
    utilization_percent: number
  }[]
}

export interface Notification {
  id: number
  type: string
  title: string
  message: string
  payload: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export interface AuditLog {
  id: number
  actor_id: number | null
  actor_name: string | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

export interface RealtimeEvent {
  event: string
  payload: Record<string, unknown>
  timestamp?: string
}
