import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  CalendarDays,
  ChevronRight,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PlusCircle,
  QrCode,
  ScanLine,
  ScrollText,
  Settings,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../context/RealtimeContext'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { NAV_ITEMS } from '../../lib/constants'
import { roleLabel } from '../../lib/format'
import { Avatar, BrandMark, StatusDot } from '../ui'
import { NotificationCenter } from './NotificationCenter'

const ICONS = {
  LayoutDashboard,
  CalendarDays,
  PlusCircle,
  ListOrdered,
  QrCode,
  ScanLine,
  Warehouse,
  BarChart3,
  Users,
  ScrollText,
  Settings,
} as const

type IconName = keyof typeof ICONS

const SECTIONS: Record<string, { title: string; labels: string[] }[]> = {
  admin: [
    {
      title: 'Operations',
      labels: ['Overview', 'Bookings', 'Docks & slots', 'Live queue', 'QR verification'],
    },
    { title: 'Reporting', labels: ['Analytics'] },
    { title: 'Administration', labels: ['Users', 'Audit log', 'Settings'] },
  ],
  staff: [
    {
      title: 'Floor',
      labels: ['Operations', 'Live queue', 'Dock board', 'QR check-in'],
    },
  ],
  driver: [
    { title: 'Appointments', labels: ['Overview', 'My bookings', 'Book a slot'] },
    { title: 'Gate', labels: ['Live queue', 'Check-in pass'] },
  ],
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { status } = useRealtime()
  const { data: warehouses } = useLiveData(() => api.warehouses.list(), [])
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  const facility = warehouses?.[0]
  const facilityName = facility?.name ?? 'Warehouse facility'
  const facilityMeta = facility ? `${facility.code} · ${facility.timezone}` : 'Loading facility...'

  if (!user) return null
  const items = NAV_ITEMS[user.role]
  const sections = SECTIONS[user.role] ?? [
    { title: roleLabel(user.role), labels: items.map((i) => i.label) },
  ]
  const activeItem =
    items.find((item) => item.path === location.pathname) ??
    items.find((item) => item.path === `/${user.role}`)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const connectionText =
    status === 'connected' ? 'Live' : status === 'reconnecting' ? 'Reconnecting' : 'Offline'

  return (
    <div className="flex min-h-screen bg-canvas">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-line bg-surface transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-popover' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <div className="leading-none">
              <p className="text-[14.5px] font-semibold tracking-[-0.02em] text-ink">Dockline</p>
              <p className="mt-0.5 text-[10.5px] text-muted">Warehouse ops</p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-md p-1 text-muted hover:bg-gray-100 hover:text-ink lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-3 mt-1 flex items-center gap-2.5 rounded-lg border border-line bg-subtle px-3 py-2">
          <Building2 className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.7} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">{facilityName}</p>
            <p className="mono truncate text-[10.5px] text-muted">{facilityMeta}</p>
          </div>
        </div>

        <nav
          className="mt-5 flex-1 space-y-5 overflow-y-auto px-3 pb-3 scrollbar-thin"
          aria-label="Main navigation"
        >
          {sections.map((section) => {
            const sectionItems = items.filter((item) => section.labels.includes(item.label))
            if (sectionItems.length === 0) return null
            return (
              <div key={section.title}>
                <p className="px-2.5 pb-1.5 text-[11px] font-medium text-muted">
                  {section.title}
                </p>
                <div className="space-y-0.5">
                  {sectionItems.map((item) => {
                    const Icon = ICONS[item.icon as IconName] ?? LayoutDashboard
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === `/${user.role}`}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors ${
                            isActive
                              ? 'bg-gray-100/90 font-medium text-ink'
                              : 'text-charcoal hover:bg-gray-50 hover:text-ink'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`h-[17px] w-[17px] shrink-0 ${isActive ? 'text-accent' : 'text-muted'}`}
                              strokeWidth={isActive ? 2 : 1.75}
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-line p-3">
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-subtle px-2.5 py-2">
            <div className="flex items-center gap-2">
              <StatusDot
                tone={
                  status === 'connected'
                    ? 'success'
                    : status === 'reconnecting'
                      ? 'warning'
                      : 'neutral'
                }
                pulse={status === 'connected'}
              />
              <span className="text-[11.5px] font-medium text-charcoal">Live sync</span>
            </div>
            <span className="text-[11px] text-muted">{connectionText}</span>
          </div>

          <div className="flex items-center gap-2.5 px-1.5 py-1.5">
            <Avatar name={user.full_name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">{user.full_name}</p>
              <p className="truncate text-[11px] text-muted">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-gray-100 hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="rounded-md p-1.5 text-charcoal hover:bg-gray-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="hidden truncate text-muted sm:inline">{facilityName}</span>
              <span className="truncate font-medium text-ink sm:hidden">
                {facility?.code ?? 'Dockline'}
              </span>
              {activeItem && (
                <>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-gray-400 sm:inline" />
                  <span className="hidden truncate font-medium text-ink sm:inline">
                    {activeItem.label}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ring-1 ring-inset sm:inline-flex ${
                status === 'connected'
                  ? 'bg-success-soft text-success ring-emerald-200/80'
                  : status === 'reconnecting'
                    ? 'bg-warning-soft text-warning ring-amber-200/90'
                    : 'bg-gray-100 text-muted ring-gray-200'
              }`}
              title="Realtime connection status"
            >
              {status === 'connected' ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {connectionText}
            </span>
            <NotificationCenter />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
