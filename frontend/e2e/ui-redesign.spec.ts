import { expect, test } from '@playwright/test'
import {
  adminUser,
  staffUser,
  driverUser,
  warehouse,
  booking,
  trucks,
  availability,
  overview,
  analyticsReport,
  queueEntry,
  queuePosition,
  paginated,
  tokenResponse,
} from '../src/test/fixtures'

// Isolated UI checks: all API responses are fixtures; no database is modified.
const roles = { admin: adminUser, staff: staffUser, driver: driverUser }
const routes = {
  admin: [
    '',
    '/bookings',
    '/docks',
    '/queue',
    '/verify',
    '/analytics',
    '/users',
    '/audit',
    '/settings',
  ],
  staff: ['', '/queue', '/docks', '/verify'],
  driver: ['', '/bookings', '/book', '/queue', '/qr'],
}

for (const role of ['admin', 'staff', 'driver'] as const) {
  test(`${role} workspace renders at desktop and mobile sizes`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      localStorage.setItem('dockline.access_token', 'ui-preview-token')
      class PreviewSocket extends EventTarget {
        static OPEN = 1
        readyState = 1
        onopen: (() => void) | null = null
        onclose: (() => void) | null = null
        constructor() {
          super()
          setTimeout(() => this.onopen?.(), 10)
        }
        send() {}
        close() {
          this.readyState = 3
        }
      }
      Object.defineProperty(window, 'WebSocket', { value: PreviewSocket })
    })
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api', '')
      let body: unknown = []
      if (path === '/auth/me' || path === '/users/me') body = roles[role]
      else if (path === '/auth/login') body = tokenResponse(roles[role])
      else if (path === '/warehouses') body = [warehouse]
      else if (path === '/trucks') body = trucks
      else if (path === '/slots/availability') body = availability
      else if (path === '/bookings') body = paginated([booking])
      else if (path === '/queue/me') body = queuePosition
      else if (path === '/queue') body = [queueEntry]
      else if (path === '/analytics/overview') body = overview
      else if (path === '/analytics/report') body = analyticsReport
      else if (path === '/users') body = paginated(Object.values(roles))
      else if (path === '/qr/verifications' || path === '/operations') body = paginated([])
      else if (path.endsWith('/qr'))
        body = {
          booking_reference: booking.reference,
          token: 'SWQ-preview',
          image_data_url:
            'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="white"/></svg>',
          generated_at: booking.created_at,
          valid_until: null,
        }
      else if (path === '/docks')
        body = ['available', 'occupied', 'reserved', 'available', 'maintenance'].map(
          (status, i) => ({
            id: i + 1,
            warehouse_id: 1,
            dock_number: `D-0${i + 1}`,
            dock_type: 'Standard',
            supported_truck_types: ['Box Truck', 'Reefer'],
            max_capacity_kg: 25000,
            supports_loading: true,
            supports_unloading: true,
            status,
            notes: null,
            current_booking_reference: null,
            current_truck_registration: null,
            created_at: booking.created_at,
          }),
        )
      await route.fulfill({ json: body })
    })

    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      for (const suffix of routes[role]) {
        await page.goto(`/${role}${suffix}`)
        await expect(page.locator('main h1').first()).toBeVisible()
        await expect(page.getByText('Opening workspace')).toHaveCount(0)
        await expect
          .poll(() =>
            page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          )
          .toBe(true)
        await expect(page.locator('a button')).toHaveCount(0)
        if (!suffix) {
          await expect(page.locator('.fleet-hero')).toBeVisible()
          await page.screenshot({
            path: `test-results/redesign-${role}-${width}.png`,
            fullPage: true,
          })
        }
      }
      if (role === 'admin') {
        await page.goto('/admin/users')
        await page.getByRole('button', { name: 'Add user' }).click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await expect(page.getByRole('textbox', { name: 'Full name' })).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Add user' })).toBeFocused()
      }
      if (width === 390) {
        await page.getByRole('button', { name: 'Open menu' }).click()
        await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeInViewport()
        await page.getByRole('button', { name: 'Close menu' }).click()
      }
    }
    expect(errors).toEqual([])
  })
}

test('sign-in image and form adapt to phones', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/login')
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true)
    await page.screenshot({ path: `test-results/redesign-login-${width}.png`, fullPage: true })
  }
})


test('lorry arrival loader fits phones and honours reduced motion', async ({ page }) => {
  let finishSession!: () => void
  const pendingSession = new Promise<void>((resolve) => { finishSession = resolve })
  await page.addInitScript(() => localStorage.setItem('dockline.access_token', 'loader-preview'))
  await page.route('**/api/**', async (route) => {
    if (new URL(route.request().url()).pathname === '/api/auth/me') {
      await pendingSession
      await route.fulfill({ json: staffUser })
    } else await route.fulfill({ json: [] })
  })
  await page.goto('/staff')
  await expect(page.getByRole('status')).toContainText('Opening staff workspace')
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.locator('.journey-lorry')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `test-results/lorry-loader-${width}.png` })
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const duration = await page.locator('.journey-lorry').evaluate((element) =>
    parseFloat(getComputedStyle(element).animationDuration))
  expect(duration).toBeLessThan(0.01)
  finishSession()
  await expect(page.getByRole('heading', { name: 'Operations console' })).toBeVisible()
  await expect(page.locator('.journey-loader')).toHaveCount(0)
})
