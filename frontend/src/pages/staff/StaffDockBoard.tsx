import { useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Wrench } from 'lucide-react'
import { Badge, Button, Card, Field, Modal, Select, Spinner, StatusDot } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { OperationActions } from '../../components/domain/OperationActions'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { formatKg } from '../../lib/format'
import type { Booking, Dock, DockStatus } from '../../types'

const STRIPE: Record<DockStatus, string> = {
  available: 'bg-success',
  reserved: 'bg-amber-500',
  occupied: 'bg-accent',
  maintenance: 'bg-amber-300',
  disabled: 'bg-gray-300',
}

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
  const occupied = (docks ?? []).filter((d) => d.status === 'occupied').length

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
        meta={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-muted shadow-card">
              <StatusDot tone="accent" />
              <strong className="tabular font-semibold text-ink">{occupied}</strong> occupied
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-muted shadow-card">
              <StatusDot tone="success" />
              <strong className="tabular font-semibold text-ink">
                {availableDocks.length}
              </strong>{' '}
              available
            </span>
          </div>
        }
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
                className="relative overflow-hidden transition-shadow duration-150 hover:shadow-card-hover"
                padded={false}
              >
                <span className={`absolute inset-x-0 top-0 h-[3px] ${STRIPE[dock.status]}`} />
                <div className="flex items-center justify-between gap-3 border-b border-line px-5 pb-3.5 pt-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-11 items-center justify-center rounded-md bg-subtle ring-1 ring-inset ring-line">
                      <span className="mono text-[12.5px] font-semibold text-ink">
                        {dock.dock_number}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-[14px] font-semibold leading-tight text-ink">
                        Dock {dock.dock_number}
                      </h2>
                      <p className="mt-0.5 text-xs text-muted">{dock.dock_type}</p>
                    </div>
                  </div>
                  <Badge value={dock.status} dot />
                </div>

                <div className="space-y-4 p-5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-muted">Max capacity</p>
                      <p className="tabular mt-1 text-[14px] font-semibold text-ink">
                        {formatKg(dock.max_capacity_kg)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-muted">Capabilities</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {dock.supports_loading && (
                          <span className="inline-flex items-center gap-1 rounded bg-subtle px-1.5 py-0.5 text-[11px] font-medium text-charcoal ring-1 ring-inset ring-line">
                            <ArrowDownToLine className="h-3 w-3 text-muted" /> Load
                          </span>
                        )}
                        {dock.supports_unloading && (
                          <span className="inline-flex items-center gap-1 rounded bg-subtle px-1.5 py-0.5 text-[11px] font-medium text-charcoal ring-1 ring-inset ring-line">
                            <ArrowUpFromLine className="h-3 w-3 text-muted" /> Unload
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span>Trucks:</span>
                    {dock.supported_truck_types.length ? (
                      dock.supported_truck_types.map((type) => (
                        <span
                          key={type}
                          className="rounded bg-subtle px-1.5 py-0.5 text-[11px] text-charcoal ring-1 ring-inset ring-line"
                        >
                          {type}
                        </span>
                      ))
                    ) : (
                      <span className="text-charcoal">Any type</span>
                    )}
                  </div>

                  {dock.notes && (
                    <p className="rounded-md bg-subtle px-3 py-2 text-xs text-charcoal ring-1 ring-inset ring-line">
                      {dock.notes}
                    </p>
                  )}

                  <div className="rounded-lg border border-line bg-subtle p-3.5">
                    {dock.current_booking_reference ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="mono text-[12.5px] font-semibold text-ink">
                            {dock.current_booking_reference}
                          </span>
                          {booking && <Badge value={booking.status} />}
                        </div>
                        <p className="mono text-xs text-charcoal">
                          {dock.current_truck_registration}
                        </p>
                        {booking && (
                          <div className="border-t border-dashed border-line-strong pt-2.5">
                            <OperationActions
                              booking={booking}
                              compact
                              onUpdated={() => void refresh()}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 py-1 text-xs text-muted">
                        <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
                        No active assignment
                      </div>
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
                          <Wrench className="h-3.5 w-3.5" /> Set maintenance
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
