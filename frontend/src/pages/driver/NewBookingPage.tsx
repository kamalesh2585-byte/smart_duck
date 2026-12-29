import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Check, Plus } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { OPERATION_TYPES, TRUCK_TYPES } from '../../lib/constants'
import { formatShortTime } from '../../lib/format'
import { Alert, Button, Card, Field, Input, Modal, Select, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import type { DailyAvailability, OperationType, TimeSlot, Truck, Warehouse } from '../../types'

export function NewBookingPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { data: warehouses } = useLiveData(() => api.warehouses.list(), [], [])
  const [warehouseId, setWarehouseId] = useState<number | null>(null)
  const { data: trucks, refresh: refreshTrucks } = useLiveData(() => api.trucks.list(), [], [])
  const [truckId, setTruckId] = useState<number | null>(null)
  const [operationType, setOperationType] = useState<OperationType>('unloading')
  const [goods, setGoods] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showTruckModal, setShowTruckModal] = useState(false)
  const [truckForm, setTruckForm] = useState({
    registration_number: '',
    truck_type: TRUCK_TYPES[0] ?? 'Box Truck',
    capacity_kg: '12000',
  })
  const [truckError, setTruckError] = useState<string | null>(null)
  const [creatingTruck, setCreatingTruck] = useState(false)

  useEffect(() => {
    if (warehouses && warehouses.length > 0 && warehouseId === null) {
      setWarehouseId(warehouses[0]!.id)
    }
  }, [warehouses, warehouseId])

  useEffect(() => {
    if (trucks && trucks.length > 0 && truckId === null) {
      setTruckId(trucks[0]!.id)
    }
  }, [trucks, truckId])

  const { data: availability, loading: loadingSlots } = useLiveData(
    () =>
      warehouseId !== null
        ? api.slots.availability(warehouseId, undefined, 7)
        : Promise.resolve([] as DailyAvailability[]),
    [warehouseId],
  )

  const days = availability ?? []
  const [activeDate, setActiveDate] = useState<string | null>(null)
  const currentDay = days.find((d) => d.date === activeDate) ?? days[0]
  useEffect(() => {
    if (currentDay && activeDate !== currentDay.date) setActiveDate(currentDay.date)
  }, [currentDay, activeDate])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (warehouseId === null || truckId === null || selectedSlot === null) {
      setError('Select a warehouse, truck and available time slot.')
      return
    }
    setSubmitting(true)
    try {
      const booking = await api.bookings.create({
        warehouse_id: warehouseId,
        truck_id: truckId,
        time_slot_id: selectedSlot.id,
        operation_type: operationType,
        goods_description: goods.trim(),
        notes: notes.trim() || undefined,
      })
      toast(`Booking ${booking.reference} confirmed`, 'success')
      navigate('/driver/bookings')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create booking')
    } finally {
      setSubmitting(false)
    }
  }

  const createTruck = async (event: React.FormEvent) => {
    event.preventDefault()
    setTruckError(null)
    setCreatingTruck(true)
    try {
      const truck = await api.trucks.create({
        registration_number: truckForm.registration_number.trim().toUpperCase(),
        truck_type: truckForm.truck_type,
        capacity_kg: Number(truckForm.capacity_kg),
      })
      await refreshTrucks()
      setTruckId(truck.id)
      setShowTruckModal(false)
      setTruckForm({
        registration_number: '',
        truck_type: TRUCK_TYPES[0] ?? 'Box Truck',
        capacity_kg: '12000',
      })
      toast('Truck registered', 'success')
    } catch (err) {
      setTruckError(err instanceof ApiError ? err.message : 'Unable to register truck')
    } finally {
      setCreatingTruck(false)
    }
  }

  const selectedWarehouse: Warehouse | undefined = warehouses?.find((w) => w.id === warehouseId)
  const selectedTruck: Truck | undefined = trucks?.find((t) => t.id === truckId)

  return (
    <>
      <PageHeader
        title="Book a slot"
        description="Choose a time that works for you. We will take care of the rest."
      />
      <form
        onSubmit={(event) => void submit(event)}
        className="grid items-start gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          <Card
            title="1. Choose date and time"
            subtitle={
              selectedWarehouse
                ? `${selectedWarehouse.name} · ${selectedWarehouse.timezone}`
                : undefined
            }
          >
            {loadingSlots ? (
              <Spinner />
            ) : (
              <div className="space-y-5">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                  {days.map((day) => {
                    const count = day.slots.reduce((sum, slot) => sum + slot.available_count, 0)
                    const active = currentDay?.date === day.date
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => {
                          setActiveDate(day.date)
                          setSelectedSlot(null)
                        }}
                        className={`min-w-[116px] rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-accent bg-accent-soft text-ink ring-1 ring-inset ring-orange-200/80'
                            : 'border-line bg-surface hover:border-gray-300 hover:bg-subtle'
                        }`}
                      >
                        <p className="text-[12.5px] font-medium text-ink">
                          {new Date(`${day.date}T12:00:00`).toLocaleDateString([], {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                        <p
                          className={`tabular mt-0.5 text-[11px] ${
                            active ? 'text-accent font-medium' : 'text-muted'
                          }`}
                        >
                          {day.is_operating_day ? `${count} open` : 'Closed'}
                        </p>
                      </button>
                    )
                  })}
                </div>
                {currentDay && currentDay.slots.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    {currentDay.slots.map((slot) => {
                      const full = slot.available_count <= 0
                      const chosen = selectedSlot?.id === slot.id
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={full}
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-3.5 py-3 text-left transition-all disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-55 ${
                            chosen
                              ? 'border-accent bg-accent text-white shadow-control'
                              : 'border-line bg-surface hover:border-accent/50 hover:shadow-card'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="tabular text-[14px] font-semibold">
                              {formatShortTime(slot.start_time)}
                            </span>
                            {chosen && <Check className="h-4 w-4 shrink-0" />}
                          </div>
                          <p
                            className={`tabular mt-0.5 text-[11.5px] ${chosen ? 'text-orange-100' : 'text-muted'}`}
                          >
                            to {formatShortTime(slot.end_time)} ·{' '}
                            {full ? 'Full' : `${slot.available_count} of ${slot.capacity} left`}
                          </p>
                          <div
                            className={`mt-2.5 h-1 w-full overflow-hidden rounded-full ${chosen ? 'bg-white/25' : 'bg-gray-100'}`}
                          >
                            <div
                              className={`h-full rounded-full ${chosen ? 'bg-white' : full ? 'bg-danger/40' : 'bg-success'}`}
                              style={{
                                width: `${slot.capacity ? (slot.available_count / slot.capacity) * 100 : 0}%`,
                              }}
                            />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="py-8 text-center text-[13px] text-muted">
                    No open slots on this date.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card title="2. Cargo details" subtitle="Specify load type and handling notes">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field labelText="Operation type">
                  <Select
                    value={operationType}
                    onChange={(event) => setOperationType(event.target.value as OperationType)}
                  >
                    {OPERATION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type === 'loading' ? 'Loading (outbound)' : 'Unloading (inbound)'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field labelText="Goods description">
                  <Input
                    value={goods}
                    onChange={(event) => setGoods(event.target.value)}
                    required
                    minLength={3}
                    placeholder="Palletised consumer goods"
                  />
                </Field>
              </div>
              <Field labelText="Notes (optional)">
                <Input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Seal number, special handling..."
                />
              </Field>
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-20">
          <Card title="Booking summary">
            <div className="space-y-4">
              <Field labelText="Warehouse">
                <Select
                  value={warehouseId ?? ''}
                  onChange={(event) => {
                    setWarehouseId(Number(event.target.value))
                    setSelectedSlot(null)
                  }}
                >
                  {warehouses?.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field labelText="Truck">
                <div className="flex gap-2">
                  <Select
                    value={truckId ?? ''}
                    onChange={(event) => setTruckId(Number(event.target.value))}
                  >
                    {trucks?.map((truck) => (
                      <option key={truck.id} value={truck.id}>
                        {truck.registration_number} · {truck.truck_type}
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowTruckModal(true)}
                    aria-label="Add truck"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
              <div className="space-y-2 rounded-lg border border-line bg-subtle p-3.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Slot</span>
                  <span className="tabular font-medium text-ink">
                    {selectedSlot
                      ? `${selectedSlot.slot_date} ${formatShortTime(selectedSlot.start_time)}`
                      : 'Not selected'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Truck</span>
                  <span className="mono font-medium text-ink">
                    {selectedTruck?.registration_number ?? '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Capacity</span>
                  <span className="tabular font-medium text-ink">
                    {selectedTruck ? `${selectedTruck.capacity_kg.toLocaleString()} kg` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Operation</span>
                  <span className="font-medium capitalize text-ink">{operationType}</span>
                </div>
              </div>
              {error && <Alert type="error">{error}</Alert>}
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={!selectedSlot || !goods.trim()}
                className="w-full"
              >
                <CalendarDays className="h-4 w-4" /> Confirm booking
              </Button>
              <p className="text-xs leading-relaxed text-muted">
                A QR check-in pass is generated on confirmation. Cancel any time before a dock is
                assigned to release capacity.
              </p>
            </div>
          </Card>
        </div>
      </form>

      <Modal
        open={showTruckModal}
        title="Register a truck"
        onClose={() => setShowTruckModal(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowTruckModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={creatingTruck}
              onClick={(event) => void createTruck(event)}
            >
              Save truck
            </Button>
          </>
        }
      >
        <form onSubmit={(event) => void createTruck(event)} className="space-y-4">
          {truckError && <Alert type="error">{truckError}</Alert>}
          <Field labelText="Registration number">
            <Input
              value={truckForm.registration_number}
              onChange={(event) =>
                setTruckForm((c) => ({ ...c, registration_number: event.target.value }))
              }
              placeholder="TRK-7001"
              className="mono"
              required
            />
          </Field>
          <Field labelText="Truck type">
            <Select
              value={truckForm.truck_type}
              onChange={(event) => setTruckForm((c) => ({ ...c, truck_type: event.target.value }))}
            >
              {TRUCK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field labelText="Capacity (kg)">
            <Input
              type="number"
              min={500}
              max={100000}
              value={truckForm.capacity_kg}
              onChange={(event) => setTruckForm((c) => ({ ...c, capacity_kg: event.target.value }))}
              required
            />
          </Field>
        </form>
      </Modal>
    </>
  )
}
