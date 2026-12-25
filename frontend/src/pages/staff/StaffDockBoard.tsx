import { useState } from 'react'
import { Badge, Button, Card, Field, Modal, Select, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { OperationActions } from '../../components/domain/OperationActions'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { formatKg } from '../../lib/format'
import type { Booking, Dock } from '../../types'

export function DockBoard({ canManageDocks = false }: { canManageDocks?: boolean }) {
  const { toast } = useToast()
  const { data: docks, loading, refresh } = useLiveData(() => api.docks.list(), [])
  const { data: bookings } = useLiveData(() => api.bookings.list({ page_size: 100 }), [])
  const [assignOpen, setAssignOpen] = useState(false)
  const [bookingId, setBookingId] = useState<number | null>(null)
  const [dockId, setDockId] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const candidates = (bookings?.items ?? []).filter((b) =>
    ['checked_in', 'waiting'].includes(b.status),
  )
  const availableDocks = (docks ?? []).filter((d) => d.status === 'available')

  const submitAssignment = async () => {
    if (bookingId === null || dockId === null) return
    setBusy(true)
    try {
      await api.docks.assign({
        booking_id: bookingId,
        dock_id: dockId,
        reason: reason || undefined,
      })
      toast('Dock assigned', 'success')
      setAssignOpen(false)
      setReason('')
      await refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to assign dock', 'error')
    } finally {
      setBusy(false)
    }
  }

  const changeStatus = async (dock: Dock, status: string) => {
    try {
      await api.docks.update(dock.id, { status })
      toast(`Dock ${dock.dock_number} set to ${status}`, 'success')
      await refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to update dock', 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Dock board"
        description="Dock occupancy, compatible capacity and in-progress operations."
        actions={
          <Button
            variant="primary"
            onClick={() => setAssignOpen(true)}
            disabled={candidates.length === 0 || availableDocks.length === 0}
          >
            Manual assignment
          </Button>
        }
      />
      {loading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(docks ?? []).map((dock) => {
            const booking: Booking | undefined = dock.current_booking_reference
              ? (bookings?.items ?? []).find((b) => b.reference === dock.current_booking_reference)
              : undefined
            return (
              <Card
                key={dock.id}
                title={`Dock ${dock.dock_number}`}
                subtitle={dock.dock_type}
                action={<Badge value={dock.status} dot />}
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-muted">Max capacity</p>
                      <p className="mono font-medium text-ink">{formatKg(dock.max_capacity_kg)}</p>
                    </div>
                    <div>
                      <p className="text-muted">Capabilities</p>
                      <p className="font-medium text-ink">
                        {dock.supports_loading ? 'Load' : ''}
                        {dock.supports_loading && dock.supports_unloading ? ' · ' : ''}
                        {dock.supports_unloading ? 'Unload' : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted">
                    Truck types:{' '}
                    {dock.supported_truck_types.length
                      ? dock.supported_truck_types.join(', ')
                      : 'Any'}
                  </p>
                  {dock.notes && (
                    <p className="rounded border border-line bg-canvas px-2.5 py-1.5 text-xs text-charcoal">
                      {dock.notes}
                    </p>
                  )}
                  <div className="rounded-md border border-line bg-canvas p-3">
                    {dock.current_booking_reference ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="mono text-xs font-semibold text-ink">
                            {dock.current_booking_reference}
                          </span>
                          {booking && <Badge value={booking.status} />}
                        </div>
                        <p className="mono text-xs text-charcoal">
                          {dock.current_truck_registration}
                        </p>
                        {booking && (
                          <OperationActions
                            booking={booking}
                            compact
                            onUpdated={() => void refresh()}
                          />
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">No active assignment</p>
                    )}
                  </div>
                  {canManageDocks && dock.status !== 'occupied' && dock.status !== 'reserved' && (
                    <div className="flex gap-2">
                      {dock.status === 'available' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void changeStatus(dock, 'maintenance')}
                        >
                          Set maintenance
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void changeStatus(dock, 'available')}
                        >
                          Mark available
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={assignOpen}
        title="Manual dock assignment"
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={bookingId === null || dockId === null}
              onClick={() => void submitAssignment()}
            >
              Assign dock
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field labelText="Checked-in / waiting booking">
            <Select
              value={bookingId ?? ''}
              onChange={(event) => setBookingId(Number(event.target.value))}
            >
              <option value="">Select booking...</option>
              {candidates.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.reference} · {b.truck_registration} ({b.truck_type},{' '}
                  {formatKg(b.truck_capacity_kg)})
                </option>
              ))}
            </Select>
          </Field>
          <Field labelText="Available dock">
            <Select
              value={dockId ?? ''}
              onChange={(event) => setDockId(Number(event.target.value))}
            >
              <option value="">Select dock...</option>
              {availableDocks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dock_number} · {d.dock_type} · {formatKg(d.max_capacity_kg)}
                </option>
              ))}
            </Select>
          </Field>
          <Field labelText="Override reason (optional)">
            <input
              className="input"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Operational exception"
            />
          </Field>
          <p className="text-xs text-muted">
            Compatibility with truck type, capacity and operation is enforced by the backend.
          </p>
        </div>
      </Modal>
    </>
  )
}
