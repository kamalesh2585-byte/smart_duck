import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import {
  adminUser,
  staffUser,
  driverUser,
  analyticsReport,
  installFetch,
  overview,
  paginated,
  tokenResponse,
} from './fixtures'

for (const [role, label, account] of [
  ['admin', 'Administrator', adminUser],
  ['staff', 'Warehouse Staff', staffUser],
  ['driver', 'Driver', driverUser],
] as const) {
  it(`shows a lorry while ${role} signs in and removes it when ready`, async () => {
    const user = userEvent.setup()
    let finishLogin!: () => void
    const pendingLogin = new Promise<void>((resolve) => {
      finishLogin = resolve
    })
    const { fetchMock } = installFetch([
      { match: (p) => p === '/api/auth/login', body: tokenResponse(account) },
      { match: (p) => p === '/api/analytics/overview', body: overview },
      { match: (p) => p === '/api/analytics/report', body: analyticsReport },
      {
        match: (p) => p.startsWith('/api/bookings') || p.startsWith('/api/users'),
        body: paginated([]),
      },
      { match: (p) => p === '/api/queue/me', status: 404, body: {} },
      { match: () => true, body: [] },
    ])
    const respond = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (input, init) => {
      if (String(input) === '/api/auth/login') await pendingLogin
      return respond(input, init)
    })
    window.history.pushState({}, '', '/login')
    render(<App />)
    await user.click(screen.getByRole('button', { name: new RegExp(label) }))
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByRole('status')).toHaveTextContent('Signing you in')
    expect(screen.getByRole('status').querySelector('.journey-lorry')).not.toBeNull()
    expect(document.querySelector('.journey-loader')).toHaveAttribute('data-role', role)
    finishLogin()
    await waitFor(() => expect(window.location.pathname).toBe(`/${role}`))
    expect(await screen.findByRole('main')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Signing you in')).not.toBeInTheDocument())
  })
}
