import { useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatRelative } from '../../lib/format'
import { Button, EmptyState, StatusDot } from '../ui'

export function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const { data, refresh } = useLiveData(() => api.notifications.list(40), [], ['notification'])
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
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-charcoal transition-colors hover:border-line hover:bg-gray-50 hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="tabular absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white ring-2 ring-surface">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-popover animate-fade-in">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-semibold text-ink">Notifications</span>
                {unread > 0 && (
                  <span className="tabular rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                    {unread}
                  </span>
                )}
              </div>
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
                    className={`flex gap-3 border-b border-gray-100 px-4 py-3.5 last:border-b-0 ${
                      item.is_read ? 'bg-surface' : 'bg-accent-soft/45'
                    }`}
                  >
                    <span className="mt-1.5">
                      <StatusDot tone={item.is_read ? 'neutral' : 'accent'} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[13px] font-medium text-ink">{item.title}</p>
                        <span className="shrink-0 text-[11px] text-muted">
                          {formatRelative(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-charcoal">{item.message}</p>
                    </div>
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
