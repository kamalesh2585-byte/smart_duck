import type { BookingStatus, DockStatus, OperationType, QueueStatus, Role } from '../types'

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: '2-digit' })
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return `${formatDate(value)}, ${formatTime(value)}`
}

export function formatShortTime(value: string | null | undefined): string {
  if (!value) return '—'
  const [hours, minutes] = value.split(':')
  if (!hours || !minutes) return value
  const hour = Number(hours)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const display = hour % 12 || 12
  return `${display}:${minutes} ${suffix}`
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) return '—'
  const diff = Date.now() - new Date(value).getTime()
  if (Number.isNaN(diff)) return '—'
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

export function formatKg(value: number): string {
  return `${value.toLocaleString()} kg`
}

export function formatWait(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return 'No compatible dock'
  if (minutes <= 0) return 'Ready now'
  if (minutes < 60) return `~${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `~${hours}h ${rest}m` : `~${hours}h`
}

const TITLE_CASE: Record<string, string> = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  arrived: 'Arrived',
  checked_in: 'Checked in',
  waiting: 'Waiting',
  dock_assigned: 'Dock assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  no_show: 'No-show',
  pending: 'Pending',
  available: 'Available',
  reserved: 'Reserved',
  occupied: 'Occupied',
  maintenance: 'Maintenance',
  disabled: 'Disabled',
  loading: 'Loading',
  unloading: 'Unloading',
  not_arrived: 'Not arrived',
  removed: 'Removed',
  driver: 'Driver',
  staff: 'Staff',
  admin: 'Administrator',
  valid: 'Valid',
  invalid: 'Invalid',
  duplicate: 'Duplicate scan',
  expired: 'Expired',
  wrong_time: 'Wrong booking date',
  not_started: 'Not started',
}

export function label(value: string | null | undefined): string {
  if (!value) return '—'
  return TITLE_CASE[value] ?? value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

export function statusTone(status: BookingStatus | DockStatus | QueueStatus | string): Tone {
  switch (status) {
    case 'completed':
    case 'available':
    case 'valid':
      return 'success'
    case 'confirmed':
    case 'dock_assigned':
    case 'reserved':
    case 'occupied':
    case 'loading':
    case 'unloading':
    case 'in_progress':
      return 'accent'
    case 'waiting':
    case 'checked_in':
    case 'arrived':
    case 'maintenance':
      return 'warning'
    case 'cancelled':
    case 'no_show':
    case 'invalid':
    case 'duplicate':
    case 'expired':
    case 'wrong_time':
    case 'disabled':
      return 'danger'
    default:
      return 'neutral'
  }
}

export function operationLabel(type: OperationType): string {
  return type === 'loading' ? 'Loading' : 'Unloading'
}

export function roleLabel(role: Role): string {
  return label(role)
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
