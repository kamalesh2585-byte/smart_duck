import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { getAccessToken, invalidateApiCache } from '../lib/api'
import type { RealtimeEvent } from '../types'

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline'

type EventListener = (event: RealtimeEvent) => void

interface RealtimeContextValue {
  status: ConnectionStatus
  revision: number
  changedEvents: string[] | null
  lastEvent: RealtimeEvent | null
  subscribe: (listener: EventListener) => () => void
}

const STATE_EVENTS = new Set([
  'queue:updated',
  'dock:updated',
  'booking:updated',
  'qr:verified',
  'notification',
])

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

function getWsBase(): string {
  const configured = import.meta.env.VITE_WS_BASE_URL
  if (configured) return configured.replace(/\/$/, '')
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [revision, setRevision] = useState(0)
  const [changedEvents, setChangedEvents] = useState<string[] | null>(null)
  const [lastEvent, setLastEvent] = useState<RealtimeEvent | null>(null)
  const listeners = useRef(new Set<EventListener>())
  const tokenRef = useRef<string | null>(getAccessToken())

  const subscribe = useCallback((listener: EventListener) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  useEffect(() => {
    let socket: WebSocket | null = null
    let reconnectTimer: number | undefined
    let heartbeatTimer: number | undefined
    let refreshTimer: number | undefined
    let attempts = 0
    let disposed = false
    let wasConnected = false
    const pendingEvents = new Set<string>()

    const connect = () => {
      if (disposed) return
      const token = getAccessToken()
      tokenRef.current = token
      if (!token) {
        setStatus('offline')
        return
      }
      setStatus(attempts === 0 ? 'connecting' : 'reconnecting')

      const url = `${getWsBase()}?token=${encodeURIComponent(token)}`
      socket = new WebSocket(url)

      socket.onopen = () => {
        attempts = 0
        setStatus('connected')
        // Initial mounts already load their data. Only resync after a reconnect.
        if (wasConnected) {
          setChangedEvents(null)
          invalidateApiCache()
          setRevision((current) => current + 1)
        }
        heartbeatTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) socket.send('ping')
        }, 25000)
        if (wasConnected) {
          window.dispatchEvent(
            new CustomEvent('dockline:toast', {
              detail: { type: 'success', message: 'Live updates reconnected' },
            }),
          )
        }
        wasConnected = true
      }

      socket.onmessage = (message) => {
        try {
          const event = JSON.parse(String(message.data)) as RealtimeEvent
          if (!STATE_EVENTS.has(event.event)) return
          pendingEvents.add(event.event)
          setLastEvent(event)
          if (STATE_EVENTS.has(event.event) && refreshTimer === undefined) {
            // One operation can emit several events; refresh once per burst.
            refreshTimer = window.setTimeout(() => {
              refreshTimer = undefined
              if (!disposed) {
                setChangedEvents([...pendingEvents])
                pendingEvents.clear()
                invalidateApiCache()
                setRevision((current) => current + 1)
              }
            }, 100)
          }
          listeners.current.forEach((listener) => listener(event))
        } catch {
          // Ignore malformed frames.
        }
      }

      socket.onclose = (closeEvent) => {
        window.clearInterval(heartbeatTimer)
        if (closeEvent.code === 4401 || closeEvent.code === 4403) {
          setStatus('offline')
          return
        }
        if (disposed) return
        setStatus('reconnecting')
        attempts += 1
        const base = Math.min(30000, 1000 * 2 ** Math.min(attempts, 5))
        const delay = base + Math.floor(Math.random() * 400)
        reconnectTimer = window.setTimeout(connect, delay)
      }

      socket.onerror = () => {
        socket?.close()
      }
    }

    connect()
    const onTokenChanged = () => {
      if (tokenRef.current !== getAccessToken()) {
        disposed = true
        window.clearTimeout(reconnectTimer)
        window.clearInterval(heartbeatTimer)
        socket?.close()
      }
    }
    window.addEventListener('dockline:unauthorized', onTokenChanged)
    return () => {
      disposed = true
      window.clearTimeout(reconnectTimer)
      window.clearTimeout(refreshTimer)
      window.clearInterval(heartbeatTimer)
      window.removeEventListener('dockline:unauthorized', onTokenChanged)
      socket?.close()
    }
  }, [])

  const value = useMemo<RealtimeContextValue>(
    () => ({ status, revision, changedEvents, lastEvent, subscribe }),
    [status, revision, changedEvents, lastEvent, subscribe],
  )
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext)
  if (!context) throw new Error('useRealtime must be used inside RealtimeProvider')
  return context
}
