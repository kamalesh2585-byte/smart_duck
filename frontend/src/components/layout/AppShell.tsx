import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PlusCircle,
  QrCode,
  ScanLine,
  ScrollText,
  Settings,
  Truck,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../context/RealtimeContext'
import { NAV_ITEMS } from '../../lib/constants'
import { initials, roleLabel } from '../../lib/format'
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

export function AppShell() {
  const { user, logout } = useAuth()
  const { status } = useRealtime()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!user) return null
  const items = NAV_ITEMS[user.role]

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
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-ink bg-ink text-white transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-white/25 bg-white/5">
              <Warehouse className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">Dockline</p>
              <p className="text-[10px] uppercase tracking-widest text-white/45">Warehouse Ops</p>
            </div>
          </div>
          <button
            type="button"
            className="text-white/60 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav
          className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4 scrollbar-thin"
          aria-label="Main navigation"
        >
          <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-widest text-white/40">
            {roleLabel(user.role)}
          </p>
          {items.map((item) => {
            const Icon = ICONS[item.icon as IconName] ?? LayoutDashboard
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === `/${user.role}`}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-white/10 font-medium text-white'
                      : 'text-white/65 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-xs font-semibold">
              {initials(user.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{user.full_name}</p>
              <p className="truncate text-[11px] text-white/50">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-white/65 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-1.5 text-charcoal hover:bg-canvas lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-muted">
              <Truck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Northgate Distribution Center</span>
              <span className="sm:hidden">NGD-01</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded border px-2 py-1 text-xs sm:inline-flex ${
                status === 'connected'
                  ? 'border-success/20 bg-success-soft text-success'
                  : status === 'reconnecting'
                    ? 'border-warning/25 bg-warning-soft text-warning'
                    : 'border-line bg-canvas text-muted'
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
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
