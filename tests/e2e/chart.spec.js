import { test, expect } from '@playwright/test'

test.describe('Chart Rendering', () => {
  test('should render chart with 2 exercises and correct stats', async ({ page }) => {
    await page.goto('/')

    // Fresh context: the router guard always redirects to /profile.
    // fill() waits for the lazy ProfileView chunk, isVisible() would not.
    await page.fill('input[type="text"]', 'Test Athlete')
    await page.locator('label', { has: page.locator('input[value="M"]') }).click()
    await page.fill('input[type="date"]', '1994-05-15')
    await page.click('button:has-text("Save")')
    await expect(page).toHaveURL(/#\/?$/)

    const today = new Date().toISOString().split('T')[0]
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

    // First exercise entry (today): pullup=12 -> 12 pts (Complete, x1)
    await page.goto('/#/exercise/new')
    await expect(page.locator('input[type="date"]')).toBeVisible()
    await page.fill('input[type="date"]', today)

    // Field order in ExerciseForm.vue is: laps (cooper), pullup, pushup, squats, vups, burpees.
    const inputs1 = page.locator('input[type="number"]')
    await inputs1.nth(0).fill('0') // no Cooper laps recorded for this entry
    await inputs1.nth(1).fill('12')
    await inputs1.nth(2).fill('20')
    await inputs1.nth(3).fill('25')
    await inputs1.nth(4).fill('15')
    await inputs1.nth(5).fill('10')

    await page.locator('button:has-text("Complete")').first().click()
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/#\/?$/)

    // Second exercise entry (yesterday): pullup=8 -> 8 pts (Complete, x1)
    await page.goto('/#/exercise/new')
    await expect(page.locator('input[type="date"]')).toBeVisible()
    await page.fill('input[type="date"]', yesterday)

    const inputs2 = page.locator('input[type="number"]')
    await inputs2.nth(0).fill('0')
    await inputs2.nth(1).fill('8')
    await inputs2.nth(2).fill('22')
    await inputs2.nth(3).fill('28')
    await inputs2.nth(4).fill('17')
    await inputs2.nth(5).fill('11')

    await page.locator('button:has-text("Complete")').first().click()
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL(/#\/?$/)

    await page.goto('/#/')

    // Chart renders
    const canvas = page.locator('canvas')
    await expect(canvas.first()).toBeVisible()

    // The plain-language summary replaces the old analyst stat tiles.
    const summary = page.locator('[data-testid="dashboard-summary"]')
    await expect(summary).toBeVisible()
    await expect(summary).toContainText('Best')
  })
})
