import { useState } from 'react'
import { Download, QrCode } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatDateTime } from '../../lib/format'
import { Alert, Button, Card, DataTable, EmptyState, Select, Spinner } from '../../components/ui'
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
            title="No active QR passes"
            description="Confirm a booking to receive a check-in pass."
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Select booking" className="lg:col-span-2">
            <div className="mb-4 max-w-xs">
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
                  <td>Booking reference</td>
                  <td className="mono font-medium text-ink">{booking.reference}</td>
                </tr>
                <tr>
                  <td>Truck</td>
                  <td className="mono">
                    {booking.truck_registration} ({booking.truck_type})
                  </td>
                </tr>
                <tr>
                  <td>Slot</td>
                  <td className="mono">
                    {booking.slot_date} · {booking.slot_start_time} – {booking.slot_end_time}
                  </td>
                </tr>
                <tr>
                  <td>Operation</td>
                  <td>{booking.operation_type}</td>
                </tr>
                <tr>
                  <td>Status</td>
                  <td>{booking.status.replace(/_/g, ' ')}</td>
                </tr>
              </DataTable>
            )}
          </Card>

          <Card title="QR pass" subtitle="Valid within the check-in window">
            {loading ? (
              <Spinner />
            ) : error ? (
              <Alert type="error">{error}</Alert>
            ) : qr ? (
              <div className="flex flex-col items-center">
                <div className="rounded-md border border-line bg-white p-3">
                  <img
                    src={qr.image_data_url}
                    alt={`QR check-in code for ${qr.booking_reference}`}
                    className="h-52 w-52"
                  />
                </div>
                <p className="mono mt-4 text-xs font-medium text-ink">{qr.booking_reference}</p>
                <p className="mono mt-1 text-[11px] text-muted">{qr.token}</p>
                {qr.valid_until && (
                  <p className="mt-3 text-center text-xs text-muted">
                    Valid until {formatDateTime(qr.valid_until)}
                  </p>
                )}
                <Button variant="primary" size="sm" className="mt-4 w-full" onClick={download}>
                  <Download className="h-3.5 w-3.5" /> Download PNG
                </Button>
                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
                  <QrCode className="h-3.5 w-3.5" /> Single-use · invalidated on cancellation
                </p>
              </div>
            ) : null}
          </Card>
        </div>
      )}
    </>
  )
}
