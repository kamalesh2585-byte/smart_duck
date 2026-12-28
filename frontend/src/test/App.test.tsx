import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { adminUser, driverUser, installFetch, overview, paginated, tokenResponse } from './fixtures'

describe('Authentication and role-based routing', () => {
  it('signs in with demo credentials and lands on the admin console', async () => {
    const user = userEvent.setup()
    const { calls } = installFetch([
      { match: (p) => p === '/api/auth/login', body: tokenResponse(adminUser) },
      { match: (p) => p === '/api/auth/me', body: adminUser },
      { match: (p) => p === '/api/analytics/overview', body: overview },
      {
        match: (p) => p === '/api/analytics/report',
        body: {
          start_date: '2026-12-19',
          end_date: '2026-12-26',
          total_arrivals: 10,
          completed_operations: 8,
          cancelled_bookings: 1,
          no_show_bookings: 0,
          average_wait_minutes: 12,
          average_loading_minutes: 40,
          average_unloading_minutes: 35,
          daily_trends: [],
          dock_utilization: [],
        },
      },
      { match: (p) => p.startsWith('/api/queue'), body: [] },
      { match: (p) => p.startsWith('/api/users'), body: paginated([adminUser]) },
      { match: (p) => p.startsWith('/api/notifications'), body: [] },
    ])
    window.history.pushState({}, '', '/login')

    render(<App />)
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(
      await screen.findByText('Operations overview', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(localStorage.getItem('dockline.access_token')).toBe('access-token')
    expect(calls.some((c) => c.path === '/api/auth/login')).toBe(true)
  })

  it('redirects a driver away from admin routes to their own console', async () => {
    localStorage.setItem('dockline.access_token', 'driver-token')
    installFetch([
      { match: (p) => p === '/api/auth/me', body: driverUser },
      { match: (p) => p.startsWith('/api/bookings'), body: paginated([]) },
      { match: (p) => p === '/api/queue/me', body: null, status: 404 },
      { match: (p) => p.startsWith('/api/queue'), body: [] },
      { match: (p) => p.startsWith('/api/notifications'), body: [] },
    ])
    window.history.pushState({}, '', '/admin/users')

    render(<App />)
    expect(await screen.findByText(/Good day, Jordan/)).toBeInTheDocument()
    expect(screen.queryByText('Users & roles')).not.toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/driver'))
  })
})
