import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react'
import { QRScanner } from '../../components/qr/QRScanner'
import { Alert, Badge, Button, Card, DataTable, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { formatDateTime, operationLabel } from '../../lib/format'
import type { QRVerifyResult } from '../../types'

export function QRVerifyPage() {
  const { toast } = useToast()
  const [result, setResult] = useState<QRVerifyResult | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [checkingIn, setCheckingIn] = useState(false)
  const { data: history, loading, refresh } = useLiveData(() => api.qr.verifications(1, 15), [])

  const verify = async (value: string) => {
    setVerifying(true)
    try {
      const isReference = !value.startsWith('SWQ-')
      const outcome = await api.qr.verify(
        isReference ? { booking_reference: value } : { token: value },
      )
      setResult(outcome)
      void refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Verification failed', 'error')
    } finally {
      setVerifying(false)
    }
  }

  const checkIn = async () => {
    if (!result?.booking_id) return
    setCheckingIn(true)
    try {
      await api.operations.checkIn(result.booking_id)
      toast(`${result.booking_reference ?? 'Truck'} checked in`, 'success')
      setResult({ ...result, message: 'Checked in and added to the live queue.' })
      void refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Check-in failed', 'error')
    } finally {
      setCheckingIn(false)
    }
  }

  const tone =
    result?.result === 'valid'
      ? 'success'
      : result?.result === 'duplicate' || result?.result === 'invalid'
        ? 'danger'
        : 'warning'

  return (
    <>
      <PageHeader
        title="QR check-in"
        description="Scan a driver pass or enter a token. Duplicate scans and expired passes are rejected."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Scan pass">
          {verifying ? (
            <Spinner label="Verifying..." />
          ) : (
            <QRScanner onScan={(value) => void verify(value)} scanningLabel="Start camera" />
          )}
        </Card>
        <Card title="Verification result">
          {!result ? (
            <p className="py-12 text-center text-sm text-muted">
              Awaiting a scan. Verification results and truck details appear here.
            </p>
          ) : (
            <div className="space-y-5">
              <div
                className={`flex items-start gap-3 rounded-md border p-4 ${
                  tone === 'success'
                    ? 'border-success/20 bg-success-soft'
                    : tone === 'danger'
                      ? 'border-danger/20 bg-danger-soft'
                      : 'border-warning/25 bg-warning-soft'
                }`}
              >
                {result.result === 'valid' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-danger" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink">
                      {result.result === 'valid' ? 'Pass verified' : 'Pass rejected'}
                    </p>
                    <Badge value={result.result} />
                  </div>
                  <p className="mt-1 text-xs text-charcoal">{result.message}</p>
                </div>
              </div>
              {result.booking_reference && (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-muted">Booking</dt>
                    <dd className="mono mt-0.5 font-medium text-ink">{result.booking_reference}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Driver</dt>
                    <dd className="mt-0.5 font-medium text-ink">{result.driver_name ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Truck</dt>
                    <dd className="mono mt-0.5 font-medium text-ink">
                      {result.truck_registration ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Type</dt>
                    <dd className="mt-0.5 font-medium text-ink">{result.truck_type ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Operation</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {result.operation_type ? operationLabel(result.operation_type) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Slot</dt>
                    <dd className="mono mt-0.5 font-medium text-ink">
                      {result.slot_date} {result.slot_start_time}
                    </dd>
                  </div>
                </dl>
              )}
              {result.result === 'valid' && result.booking_id && (
                <Button variant="primary" loading={checkingIn} onClick={() => void checkIn()}>
                  <ClipboardCheck className="h-4 w-4" /> Confirm check-in
                </Button>
              )}
              <Alert type="info">
                Every scan is logged with the verifier, outcome and timestamp for audit.
              </Alert>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-6" title="Recent verification scans">
        {loading ? (
          <Spinner />
        ) : (
          <DataTable
            headers={['Time', 'Booking', 'Result', 'Detail', 'Scanned by']}
            empty={!history?.items.length}
          >
            {history?.items.map((record) => (
              <tr key={record.id}>
                <td className="mono text-xs">{formatDateTime(record.scanned_at)}</td>
                <td className="mono text-xs">
                  {record.booking_reference ?? record.booking_id ?? 'Unknown'}
                </td>
                <td>
                  <Badge value={record.result} />
                </td>
                <td className="max-w-md text-xs text-muted">{record.detail}</td>
                <td className="text-xs">{record.scanned_by_name}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
    </>
  )
}
