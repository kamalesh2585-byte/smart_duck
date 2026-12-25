import { useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatRelative } from '../../lib/format'
import { Button, EmptyState } from '../ui'

export function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const { data, refresh } = useLiveData(() => api.notifications.list(40), [])
  const items = data ?? []
  const unread = items.filter((item) => !item.is_read).length

  const markAllRead = async () => {
    await api.notifications.markRead()
    await refresh()
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label="Notifications"
        className="relative rounded-md p-2 text-charcoal hover:bg-canvas"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="mono absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-10 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-surface shadow-popover">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold text-ink">Notifications</span>
              {unread > 0 && (
                <Button variant="ghost" size="sm" onClick={() => void markAllRead()}>
                  <Check className="h-3.5 w-3.5" /> Mark all read
                </Button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto scrollbar-thin">
              {items.length === 0 ? (
                <EmptyState
                  title="No notifications yet"
                  description="Updates about bookings, queues and docks appear here."
                />
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className={`border-b border-line px-4 py-3 last:border-b-0 ${item.is_read ? 'bg-surface' : 'bg-accent-soft/40'}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">{item.title}</p>
                      <span className="text-[11px] text-muted">
                        {formatRelative(item.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal">{item.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
