import { expect, test } from '@playwright/test'

const PASSWORD = 'DemoPass123!'

async function signIn(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Work email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: /sign in/i }).click()
}

test.describe('Dockline end-to-end critical flows', () => {
  test('admin accesses dashboards, analytics, users, audit log and settings', async ({ page }) => {
    await signIn(page, 'admin@warehouse.demo')
    await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Live queue' })).toBeVisible()

    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Analytics' }).click()
    await expect(page.getByRole('heading', { name: 'Analytics & reporting' })).toBeVisible()
    await expect(page.getByRole('button', { name: /export csv/i })).toBeVisible()

    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await nav.getByRole('link', { name: 'Users' }).click()
    await expect(page.getByRole('heading', { name: 'Users & roles' })).toBeVisible()
    await expect(page.getByText('admin@warehouse.demo')).toBeVisible()

    await nav.getByRole('link', { name: 'Audit log' }).click()
    await expect(page.getByRole('heading', { name: 'Audit log' })).toBeVisible()

    await nav.getByRole('link', { name: 'Settings' }).click()
    await expect(page.getByRole('heading', { name: 'Warehouse settings' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Northgate Distribution Center',
    )
  })

  test('driver books an available slot, views QR pass and cancels cleanly', async ({ page }) => {
    await signIn(page, 'driver1@warehouse.demo')
    await expect(page.getByRole('heading', { name: /Good day/ })).toBeVisible()

    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Book a slot' }).click()
    await expect(page.getByRole('heading', { name: 'Book a slot' })).toBeVisible()
    const slot = page.locator('button:not([disabled])').filter({ hasText: /left/ }).first()
    await expect(slot).toBeVisible()
    await slot.click()
    await page.getByPlaceholder('Palletised consumer goods').fill('E2E test pallets')
    await page.getByRole('button', { name: /confirm booking/i }).click()

    await expect(page).toHaveURL(/\/driver\/bookings$/)
    const row = page.locator('tbody tr').first()
    await expect(row).toBeVisible({ timeout: 30_000 })
    const reference = (await row.locator('td').first().innerText()).trim()
    expect(reference).toMatch(/^SW-/)

    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await nav.getByRole('link', { name: 'Check-in pass' }).click()
    await expect(page.getByRole('heading', { name: 'Check-in pass' })).toBeVisible()
    await expect(page.locator(`option:has-text("${reference}")`).first()).toBeAttached()
    await expect(page.locator('img[alt^="QR check-in code"]')).toBeVisible({ timeout: 30_000 })

    await nav.getByRole('link', { name: 'My bookings' }).click()
    const bookingRow = page.locator('tr').filter({ hasText: reference }).first()
    await bookingRow.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Confirm cancellation' }).click()
    await expect(page.getByText(`Booking ${reference} cancelled`)).toBeVisible({ timeout: 90_000 })
  })

  test('staff checks live queue, dock board and QR verification', async ({ page }) => {
    await signIn(page, 'staff1@warehouse.demo')
    await expect(page.getByRole('heading', { name: 'Operations console' })).toBeVisible()

    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await nav.getByRole('link', { name: 'Live queue' }).click()
    await expect(page.getByRole('heading', { name: 'Live queue management' })).toBeVisible()

    await nav.getByRole('link', { name: 'Dock board' }).click()
    await expect(page.getByRole('heading', { name: 'Dock board' })).toBeVisible()
    await expect(page.getByText('Dock D-01')).toBeVisible()

    await nav.getByRole('link', { name: 'QR check-in' }).click()
    await expect(page.getByRole('heading', { name: 'QR check-in' })).toBeVisible()
    await page.getByLabel('QR token or booking reference').fill('SWQ-invalid-e2e-token')
    await page.getByRole('button', { name: 'Verify' }).click()
    await expect(page.getByText('Pass rejected')).toBeVisible({ timeout: 30_000 })
  })
})
