import { useState } from 'react'
import { Download, QrCode } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatDateTime, operationLabel } from '../../lib/format'
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Select,
  Spinner,
} from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import type { QRCode } from '../../types'

export function DriverQRPage() {
  const { data: bookings, loading: loadingBookings } = useLiveData(
    () => api.bookings.list({ page_size: 100 }),
    [],
  )
  const eligible = (bookings?.items ?? []).filter(
    (b) => b.has_qr && !['completed', 'cancelled', 'no_show'].includes(b.status),
  )
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const activeId = eligible.find((b) => b.id === selectedId)?.id ?? eligible[0]?.id ?? null

  const {
    data: qr,
    loading,
    error,
  } = useLiveData(
    () => (activeId !== null ? api.bookings.qr(activeId) : Promise.resolve(null as QRCode | null)),
    [activeId],
  )

  const download = () => {
    if (!qr) return
    const link = document.createElement('a')
    link.href = qr.image_data_url
    link.download = `check-in-${qr.booking_reference}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const booking = eligible.find((b) => b.id === activeId)

  return (
    <>
      <PageHeader
        title="Check-in pass"
        description="Show this QR code to warehouse staff upon arrival. Each pass is single-use."
      />
      {loadingBookings ? (
        <Spinner />
      ) : eligible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<QrCode className="h-5 w-5" />}
            title="No active QR passes"
            description="Confirm a booking to receive a check-in pass."
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Appointment details" className="lg:col-span-2">
            <div className="mb-5 max-w-md">
              <label className="label" htmlFor="qr-booking">
                Booking
              </label>
              <Select
                id="qr-booking"
                value={activeId ?? ''}
                onChange={(event) => setSelectedId(Number(event.target.value))}
              >
                {eligible.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.reference} · {item.truck_registration} · {item.slot_date}
                  </option>
                ))}
              </Select>
            </div>
            {booking && (
              <DataTable headers={['Field', 'Value']}>
                <tr>
                  <td className="text-muted">Booking reference</td>
                  <td className="mono font-medium text-ink">{booking.reference}</td>
                </tr>
                <tr>
                  <td className="text-muted">Truck</td>
                  <td className="mono text-ink">
                    {booking.truck_registration}{' '}
                    <span className="font-sans text-muted">({booking.truck_type})</span>
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">Slot</td>
                  <td className="tabular text-ink">
                    {booking.slot_date} · {booking.slot_start_time} – {booking.slot_end_time}
                  </td>
                </tr>
                <tr>
                  <td className="text-muted">Operation</td>
                  <td className="text-ink">{operationLabel(booking.operation_type)}</td>
                </tr>
                <tr>
                  <td className="text-muted">Status</td>
                  <td>
                    <Badge value={booking.status} dot />
                  </td>
                </tr>
              </DataTable>
            )}
          </Card>

          <Card className="overflow-hidden" padded={false}>
            <div className="border-b border-line bg-subtle px-5 py-3.5">
              <h2 className="card-title">Gate pass</h2>
              <p className="mt-0.5 text-xs text-muted">Valid only on the booked warehouse date</p>
            </div>
            <div className="p-5">
              {loading ? (
                <Spinner />
              ) : error ? (
                <Alert type="error">{error}</Alert>
              ) : qr ? (
                <div className="flex flex-col items-center">
                  <div className="rounded-xl border border-line bg-white p-4 shadow-card">
                    <img
                      src={qr.image_data_url}
                      alt={`QR check-in code for ${qr.booking_reference}`}
                      className="h-52 w-52"
                    />
                  </div>
                  <p className="mono mt-4 text-[13px] font-semibold text-ink">
                    {qr.booking_reference}
                  </p>
                  <p className="mono mt-1 max-w-full truncate text-[11px] text-muted">{qr.token}</p>
                  {qr.valid_until && (
                    <p className="mt-2.5 text-center text-xs text-muted">
                      Valid until {formatDateTime(qr.valid_until)}
                    </p>
                  )}
                  <div className="my-5 w-full border-t border-dashed border-line-strong" />
                  <Button variant="primary" className="w-full" onClick={download}>
                    <Download className="h-4 w-4" /> Download PNG
                  </Button>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
                    <QrCode className="h-3.5 w-3.5" /> Single-use · invalidated on cancellation
                  </p>
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}
