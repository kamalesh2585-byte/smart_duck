import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../context/ToastContext'
import { AuthProvider } from '../context/AuthContext'
import { RealtimeProvider } from '../context/RealtimeContext'
import { NewBookingPage } from '../pages/driver/NewBookingPage'
import { availability, booking, driverUser, installFetch, trucks, warehouse } from './fixtures'

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>
          <RealtimeProvider>
            <NewBookingPage />
          </RealtimeProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('Driver slot booking', () => {
  it('disables full slots and submits an atomic booking for the chosen slot', async () => {
    const user = userEvent.setup()
    localStorage.setItem('dockline.access_token', 'driver-token')
    const { calls } = installFetch([
      { match: (p) => p === '/api/auth/me', body: driverUser },
      { match: (p) => p === '/api/warehouses', body: [warehouse] },
      { match: (p) => p === '/api/trucks', body: trucks },
      { match: (p) => p.startsWith('/api/slots/availability'), body: availability },
      {
        match: (p, init) => p === '/api/bookings' && init?.method === 'POST',
        body: booking,
        status: 201,
      },
    ])
    renderPage()

    expect(await screen.findByText('8:00 AM')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /9:00 AM.*Full/ })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /8:00 AM.*2 of 3 left/ }))
    await user.type(
      screen.getByPlaceholderText('Palletised consumer goods'),
      'Palletised consumer goods',
    )
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      const post = calls.find((c) => c.path === '/api/bookings' && c.init?.method === 'POST')
      expect(post).toBeDefined()
      expect(JSON.parse(String(post!.init!.body))).toMatchObject({
        warehouse_id: 1,
        truck_id: 10,
        time_slot_id: 101,
        operation_type: 'unloading',
        goods_description: 'Palletised consumer goods',
      })
    })
  })
})
