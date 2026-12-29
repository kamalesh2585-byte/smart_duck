import type {
  AnalyticsReport,
  AuditLog,
  Booking,
  BookingStatus,
  Dock,
  DockAssignment,
  DockMaintenance,
  Notification,
  Operation,
  OperationType,
  OverviewMetrics,
  Paginated,
  QRCode,
  QRVerificationRecord,
  QRVerifyResult,
  QueueEntry,
  QueuePosition,
  TokenResponse,
  Truck,
  User,
  Warehouse,
  DailyAvailability,
} from '../types'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'
const TOKEN_KEY = 'dockline.access_token'
const REFRESH_KEY = 'dockline.refresh_token'

export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, unknown>

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setTokens(access: string, refresh: string): void {
  invalidateApiCache()
  localStorage.setItem(TOKEN_KEY, access)
  localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearTokens(): void {
  invalidateApiCache()
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem(REFRESH_KEY)
  if (!refresh) return null
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          signal: AbortSignal.timeout(20000),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refresh }),
        })
        if (!response.ok) {
          clearTokens()
          return null
        }
        const data = (await response.json()) as TokenResponse
        setTokens(data.access_token, data.refresh_token)
        return data.access_token
      } catch {
        clearTokens()
        return null
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const token = getAccessToken()
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    signal: options.signal ?? AbortSignal.timeout(20000),
  })
  if (response.status === 401 && retry) {
    const newToken = await refreshAccessToken()
    if (newToken) return request<T>(path, options, false)
    clearTokens()
    window.dispatchEvent(new CustomEvent('dockline:unauthorized'))
  }
  if (!response.ok) {
    let code = 'request_failed'
    let message = `Request failed (${response.status})`
    let details: Record<string, unknown> = {}
    try {
      const body = (await response.json()) as {
        error?: { code?: string; message?: string; details?: Record<string, unknown> }
        detail?: unknown
      }
      code = body.error?.code ?? 'request_failed'
      message = body.error?.message ?? (typeof body.detail === 'string' ? body.detail : message)
      details = body.error?.details ?? {}
    } catch {
      // Non-JSON error body.
    }
    throw new ApiError(response.status, code, message, details)
  }
  if (options.method && options.method !== 'GET') invalidateApiCache()
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

// Share identical reads across components, including StrictMode's repeated mount.
// Cache is short-lived, bounded, and scoped to the signed-in access token.
const readCache = new Map<string, { promise: Promise<unknown>; expires: number }>()
export function invalidateApiCache(): void {
  readCache.clear()
}

function get<T>(path: string): Promise<T> {
  const key = `${getAccessToken() ?? ''}:${path}`
  const cached = readCache.get(key)
  if (cached && cached.expires > Date.now()) return cached.promise as Promise<T>
  if (readCache.size >= 100) readCache.delete(readCache.keys().next().value!)
  const entry = { promise: request<T>(path), expires: Number.POSITIVE_INFINITY }
  readCache.set(key, entry)
  void entry.promise.then(
    () => {
      entry.expires = Date.now() + 5000
    },
    () => {
      if (readCache.get(key) === entry) readCache.delete(key)
    },
  )
  return entry.promise
}
const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
const patch = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) })

export type BookingFilters = {
  warehouse_id?: number
  status?: string
  date_from?: string
  date_to?: string
  search?: string
  page?: number
  page_size?: number
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      post<TokenResponse>('/auth/login', { email, password }),
    register: (payload: {
      email: string
      full_name: string
      phone?: string
      password: string
      license_number?: string
    }) => post<TokenResponse>('/auth/register', payload),
    me: () => get<User>('/auth/me'),
    refresh: (refresh_token: string) => post<TokenResponse>('/auth/refresh', { refresh_token }),
  },
  users: {
    me: () => get<User>('/users/me'),
    updateMe: (
      payload: Partial<Pick<User, 'full_name' | 'phone' | 'license_number'>> & {
        password?: string
      },
    ) => patch<User>('/users/me', payload),
    list: (params: { role?: string; search?: string; page?: number; page_size?: number } = {}) =>
      get<Paginated<User>>(`/users${buildQuery(params)}`),
    create: (payload: {
      email: string
      full_name: string
      phone?: string
      password: string
      role: string
      warehouse_id?: number
      employee_code?: string
      license_number?: string
    }) => post<User>('/users', payload),
    update: (id: number, payload: Record<string, unknown>) => patch<User>(`/users/${id}`, payload),
    auditLogs: (limit = 100) => get<AuditLog[]>(`/users/audit-logs${buildQuery({ limit })}`),
  },
  drivers: {
    list: () =>
      get<
        {
          id: number
          full_name: string
          email: string
          phone: string | null
          total_bookings: number
        }[]
      >('/drivers'),
  },
  trucks: {
    list: () => get<Truck[]>('/trucks'),
    create: (payload: { registration_number: string; truck_type: string; capacity_kg: number }) =>
      post<Truck>('/trucks', payload),
    update: (id: number, payload: Partial<Truck>) => patch<Truck>(`/trucks/${id}`, payload),
  },
  warehouses: {
    list: () => get<Warehouse[]>('/warehouses'),
    create: (payload: Record<string, unknown>) => post<Warehouse>('/warehouses', payload),
    update: (id: number, payload: Record<string, unknown>) =>
      patch<Warehouse>(`/warehouses/${id}`, payload),
    updateSlotConfig: (id: number, payload: Record<string, unknown>) =>
      patch<Warehouse['slot_configuration']>(`/warehouses/${id}/slot-configuration`, payload),
  },
  slots: {
    availability: (warehouseId: number, startDate?: string, days = 7) =>
      get<DailyAvailability[]>(
        `/slots/availability${buildQuery({ warehouse_id: warehouseId, start_date: startDate, days })}`,
      ),
  },
  bookings: {
    list: (filters: BookingFilters = {}) =>
      get<Paginated<Booking>>(`/bookings${buildQuery(filters)}`),
    get: (id: number) => get<Booking>(`/bookings/${id}`),
    create: (payload: {
      warehouse_id: number
      truck_id: number
      time_slot_id: number
      operation_type: OperationType
      goods_description: string
      notes?: string
    }) => post<Booking>('/bookings', payload),
    cancel: (id: number, reason?: string) => post<Booking>(`/bookings/${id}/cancel`, { reason }),
    qr: (id: number) => get<QRCode>(`/bookings/${id}/qr`),
    updateStatus: (id: number, status: BookingStatus, reason?: string) =>
      post<Booking>(`/bookings/${id}/status`, { status, reason }),
  },
  docks: {
    list: (warehouseId?: number) =>
      get<Dock[]>(`/docks${buildQuery({ warehouse_id: warehouseId })}`),
    create: (payload: Record<string, unknown>) => post<Dock>('/docks', payload),
    update: (id: number, payload: Record<string, unknown>) => patch<Dock>(`/docks/${id}`, payload),
    assignments: (warehouseId?: number, activeOnly = false) =>
      get<DockAssignment[]>(
        `/docks/assignments${buildQuery({ warehouse_id: warehouseId, active_only: activeOnly })}`,
      ),
    assign: (payload: { booking_id: number; dock_id: number; reason?: string }) =>
      post<DockAssignment>('/docks/assignments', payload),
    maintenances: (warehouseId?: number) =>
      get<DockMaintenance[]>(`/docks/maintenances${buildQuery({ warehouse_id: warehouseId })}`),
    createMaintenance: (payload: {
      dock_id: number
      start_at: string
      end_at: string
      reason: string
    }) => post<DockMaintenance>('/docks/maintenances', payload),
  },
  queue: {
    list: (warehouseId?: number) =>
      get<QueueEntry[]>(`/queue${buildQuery({ warehouse_id: warehouseId })}`),
    me: () => get<QueuePosition>('/queue/me'),
    updatePriority: (bookingId: number, priority: number, reason?: string) =>
      patch<QueueEntry>(`/queue/${bookingId}/priority`, { priority, reason }),
  },
  qr: {
    verify: (payload: { token?: string; booking_reference?: string }) =>
      post<QRVerifyResult>('/qr/verify', payload),
    verifications: (page = 1, page_size = 20) =>
      get<Paginated<QRVerificationRecord>>(`/qr/verifications${buildQuery({ page, page_size })}`),
  },
  operations: {
    list: (
      params: { warehouse_id?: number; status?: string; page?: number; page_size?: number } = {},
    ) => get<Paginated<Operation>>(`/operations${buildQuery(params)}`),
    checkIn: (bookingId: number) =>
      post<{ booking_id: number; status: string; checked_in_at: string }>(
        `/operations/${bookingId}/check-in`,
      ),
    start: (bookingId: number, notes?: string) =>
      post<Operation>(`/operations/${bookingId}/start`, { notes }),
    complete: (bookingId: number, payload?: { notes?: string; duration_minutes?: number }) =>
      post<Operation>(`/operations/${bookingId}/complete`, payload),
  },
  analytics: {
    overview: (warehouseId?: number, day?: string) =>
      get<OverviewMetrics>(`/analytics/overview${buildQuery({ warehouse_id: warehouseId, day })}`),
    report: (startDate?: string, endDate?: string, warehouseId?: number) =>
      get<AnalyticsReport>(
        `/analytics/report${buildQuery({ start_date: startDate, end_date: endDate, warehouse_id: warehouseId })}`,
      ),
    reportPdfUrl: (startDate?: string, endDate?: string, warehouseId?: number) => {
      const query = buildQuery({
        start_date: startDate,
        end_date: endDate,
        warehouse_id: warehouseId,
      })
      return `${API_BASE}/analytics/report.pdf${query}`
    },
  },
  notifications: {
    list: (limit = 50, unreadOnly = false) =>
      get<Notification[]>(`/notifications${buildQuery({ limit, unread_only: unreadOnly })}`),
    markRead: (ids?: number[]) => post<{ updated: number }>('/notifications/read', { ids }),
  },
}

export function downloadPdf(startDate?: string, endDate?: string, warehouseId?: number): void {
  const url = api.analytics.reportPdfUrl(startDate, endDate, warehouseId)
  const token = getAccessToken()
  fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    .then((res) => {
      if (!res.ok) throw new Error('Export failed')
      return res.blob()
    })
    .then((blob) => {
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `warehouse-report-${startDate ?? 'latest'}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(objectUrl)
    })
    .catch(() => {
      window.dispatchEvent(
        new CustomEvent('dockline:toast', {
          detail: { type: 'error', message: 'PDF export failed' },
        }),
      )
    })
}
