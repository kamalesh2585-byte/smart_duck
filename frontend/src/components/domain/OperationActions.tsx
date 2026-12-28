import { useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { Button } from '../ui'
import type { Booking } from '../../types'

export function OperationActions({
  booking,
  onUpdated,
  compact = false,
}: {
  booking: Booking
  onUpdated?: () => void
  compact?: boolean
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key)
    try {
      await action()
      toast(success, 'success')
      onUpdated?.()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Action failed', 'error')
    } finally {
      setBusy(null)
    }
  }

  const size = compact ? 'sm' : 'md'
  const status = booking.status

  if (status === 'confirmed' || status === 'arrived') {
    return (
      <Button
        size={size}
        variant="primary"
        loading={busy === 'checkin'}
        onClick={() =>
          void run(
            'checkin',
            () => api.operations.checkIn(booking.id),
            `${booking.reference} checked in`,
          )
        }
      >
        Check in
      </Button>
    )
  }
  if (status === 'dock_assigned') {
    return (
      <Button
        size={size}
        variant="primary"
        loading={busy === 'start'}
        onClick={() =>
          void run(
            'start',
            () => api.operations.start(booking.id),
            `Operation started for ${booking.reference}`,
          )
        }
      >
        {booking.operation_type === 'unloading' ? 'Start unloading' : 'Start loading'}
      </Button>
    )
  }
  if (status === 'in_progress') {
    return (
      <Button
        size={size}
        variant="primary"
        loading={busy === 'complete'}
        onClick={() =>
          void run(
            'complete',
            () => api.operations.complete(booking.id),
            `Operation completed for ${booking.reference}`,
          )
        }
      >
        {booking.operation_type === 'unloading' ? 'Finish unloading' : 'Finish loading'}
      </Button>
    )
  }
  return <span className="text-xs text-muted">—</span>
}
