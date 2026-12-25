import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../context/ToastContext'
import { RealtimeProvider } from '../context/RealtimeContext'
import { DriverQueuePage } from '../pages/driver/DriverQueuePage'
import { installFetch, queueEntry, queuePosition } from './fixtures'

type MockSocket = { emit: (event: object) => void; close: () => void }
function sockets(): MockSocket[] {
  return (globalThis.WebSocket as unknown as { instances: MockSocket[] }).instances
}

describe('Realtime queue updates and reconnection', () => {
  it('refetches live queue data when a queue:updated WebSocket event arrives', async () => {
    localStorage.setItem('dockline.access_token', 'driver-token')
    const { fetchMock } = installFetch([
      { match: (p) => p === '/api/queue/me', body: queuePosition },
      {
        match: (p) => p === '/api/queue',
        body: () => [
          queueEntry,
          {
            ...queueEntry,
            id: 2,
            booking_id: 56,
            booking_reference: 'SW-20261227-0056',
            position: 2,
          },
        ],
      },
    ])

    render(
      <MemoryRouter>
        <ToastProvider>
          <RealtimeProvider>
            <DriverQueuePage />
          </RealtimeProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Live queue')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('SW-20261227-0055').length).toBeGreaterThan(0))
    const before = fetchMock.mock.calls.filter(([url]) => String(url) === '/api/queue').length

    act(() => sockets()[0]?.emit({ event: 'queue:updated', payload: { warehouse_id: 1 } }))

    await waitFor(() => {
      const after = fetchMock.mock.calls.filter(([url]) => String(url) === '/api/queue').length
      expect(after).toBeGreaterThan(before)
    })
  })

  it('shows a reconnection notice when the socket drops and recovers', async () => {
    localStorage.setItem('dockline.access_token', 'driver-token')
    installFetch([{ match: () => true, body: [] }])

    render(
      <MemoryRouter>
        <ToastProvider>
          <RealtimeProvider>
            <div>Connected view</div>
          </RealtimeProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(sockets().length).toBeGreaterThanOrEqual(1))
    act(() => sockets()[0]?.close())

    await waitFor(() => expect(sockets().length).toBeGreaterThanOrEqual(2), { timeout: 5000 })
    await waitFor(() => expect(screen.getByText('Live updates reconnected')).toBeInTheDocument())
  })
})
