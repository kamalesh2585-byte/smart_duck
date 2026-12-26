import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, ScanLine, XCircle } from 'lucide-react'
import { QRScanner } from '../../components/qr/QRScanner'
import { Alert, Badge, Button, Card, DataTable, EmptyState, Spinner } from '../../components/ui'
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
        <Card title="Scan pass" subtitle="Use the gate camera or manual lookup">
          {verifying ? (
            <Spinner label="Verifying..." />
          ) : (
            <QRScanner onScan={(value) => void verify(value)} scanningLabel="Start camera" />
          )}
        </Card>
        <Card title="Verification result" subtitle="Check-in eligibility and booking details">
          {!result ? (
            <EmptyState
              icon={<ScanLine className="h-5 w-5" />}
              title="Awaiting a scan"
              description="Verification results and truck details appear here immediately after scanning."
            />
          ) : (
            <div className="space-y-5">
              <div
                className={`flex items-start gap-3 rounded-lg border p-4 ${
                  tone === 'success'
                    ? 'border-emerald-200/90 bg-success-soft'
                    : tone === 'danger'
                      ? 'border-red-200/90 bg-danger-soft'
                      : 'border-amber-200/90 bg-warning-soft'
                }`}
              >
                {result.result === 'valid' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-danger" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold text-ink">
                      {result.result === 'valid' ? 'Pass verified' : 'Pass rejected'}
                    </p>
                    <Badge value={result.result} />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal">{result.message}</p>
                </div>
              </div>
              {result.booking_reference && (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 rounded-lg border border-line bg-subtle p-4 text-[13px]">
                  <div>
                    <dt className="text-xs text-muted">Booking</dt>
                    <dd className="mono mt-0.5 font-medium text-ink">{result.booking_reference}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Driver</dt>
                    <dd className="mt-0.5 font-medium text-ink">{result.driver_name ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Truck</dt>
                    <dd className="mono mt-0.5 font-medium text-ink">
                      {result.truck_registration ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Type</dt>
                    <dd className="mt-0.5 font-medium text-ink">{result.truck_type ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Operation</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {result.operation_type ? operationLabel(result.operation_type) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Slot</dt>
                    <dd className="tabular mt-0.5 font-medium text-ink">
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

      <Card
        className="mt-6"
        title="Recent verification scans"
        subtitle="Latest gate check-in attempts"
      >
        {loading ? (
          <Spinner />
        ) : (
          <DataTable
            headers={['Time', 'Booking', 'Result', 'Detail', 'Scanned by']}
            empty={!history?.items.length}
          >
            {history?.items.map((record) => (
              <tr key={record.id}>
                <td className="tabular whitespace-nowrap text-xs text-muted">
                  {formatDateTime(record.scanned_at)}
                </td>
                <td className="mono whitespace-nowrap text-[12.5px] font-medium text-ink">
                  {record.booking_reference ?? record.booking_id ?? 'Unknown'}
                </td>
                <td>
                  <Badge value={record.result} dot />
                </td>
                <td className="max-w-md text-xs text-charcoal">{record.detail}</td>
                <td className="whitespace-nowrap text-xs text-muted">{record.scanned_by_name}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
    </>
  )
}
