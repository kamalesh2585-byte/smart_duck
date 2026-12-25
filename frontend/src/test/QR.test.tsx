import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QRScanner } from '../components/qr/QRScanner'
import { ToastProvider } from '../context/ToastContext'
import { AuthProvider } from '../context/AuthContext'
import { RealtimeProvider } from '../context/RealtimeContext'
import { QRVerifyPage } from '../pages/staff/QRVerifyPage'
import { installFetch, staffUser } from './fixtures'

describe('QR scanner and verification', () => {
  it('falls back to manual token entry when camera access is unavailable', async () => {
    const user = userEvent.setup()
    const onScan = vi.fn()
    render(<QRScanner onScan={onScan} />)

    await user.click(screen.getByRole('button', { name: /start camera/i }))
    expect(screen.getByText(/camera access is unavailable/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/qr token or booking reference/i), 'SWQ-demo-token')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(onScan).toHaveBeenCalledWith('SWQ-demo-token')
  })

  it('rejects duplicate scans and allows check-in on a valid pass', async () => {
    const user = userEvent.setup()
    let mode: 'valid' | 'duplicate' = 'valid'
    const { calls } = installFetch([
      { match: (p) => p === '/api/auth/me', body: staffUser },
      {
        match: (p) => p === '/api/qr/verifications',
        body: { items: [], total: 0, page: 1, page_size: 15, pages: 1 },
      },
      {
        match: (p, init) => p === '/api/qr/verify' && init?.method === 'POST',
        body: () =>
          mode === 'valid'
            ? {
                result: 'valid',
                message: 'Pass verified and within check-in window.',
                booking_id: 55,
                booking_reference: 'SW-20261227-0055',
                driver_name: 'Jordan Lee',
                truck_registration: 'TRK-1001',
                truck_type: 'Box Truck',
                warehouse_id: 1,
                warehouse_name: 'Northgate Distribution Center',
                operation_type: 'unloading',
                goods_description: 'Palletised goods',
                slot_date: '2026-12-27',
                slot_start_time: '08:00:00',
                checked_in_at: null,
              }
            : {
                result: 'duplicate',
                message: 'This QR pass has already been used.',
                booking_id: null,
              },
      },
      {
        match: (p, init) => p === '/api/operations/55/check-in' && init?.method === 'POST',
        body: { booking_id: 55, status: 'checked_in', checked_in_at: '2026-12-26T10:00:00Z' },
      },
    ])
    localStorage.setItem('dockline.access_token', 'staff-token')

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <RealtimeProvider>
              <QRVerifyPage />
            </RealtimeProvider>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText(/qr token or booking reference/i), 'SWQ-valid-token')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('Pass verified')).toBeInTheDocument()
    expect(screen.getByText('SW-20261227-0055')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm check-in/i }))
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/api/operations/55/check-in')).toBe(true),
    )

    mode = 'duplicate'
    await user.type(screen.getByLabelText(/qr token or booking reference/i), 'SWQ-valid-token')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('Pass rejected')).toBeInTheDocument()
    expect(screen.getByText('Duplicate scan')).toBeInTheDocument()
  })
})
