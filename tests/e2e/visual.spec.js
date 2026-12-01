import { test, expect } from '@playwright/test'

/**
 * Visual baselines for the token refactor.
 * Data is seeded into localStorage so screenshots never depend on today's date.
 * Desktop only: the mobile project would need its own set of baselines.
 */
const PROFILE = { name: 'Test Athlete', gender: 'M', dob: '1994-05-15', email: '' }

const TESTS = [
  {
    date: '2026-11-10',
    pullup: 8,
    pushup: 22,
    squats: 28,
    vups: 17,
    burpees: 11,
    cooper: 7,
  },
  {
    date: '2026-11-20',
    pullup: 12,
    pushup: 20,
    squats: 25,
    vups: 15,
    burpees: 10,
    cooper: 8,
  },
]

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name === 'mobile', 'desktop baselines only')
  await page.addInitScript(
    ({ profile, tests }) => {
      localStorage.setItem('user_profile_v1', JSON.stringify(profile))
      localStorage.setItem('user_tests_v1', JSON.stringify(tests))
    },
    { profile: PROFILE, tests: TESTS },
  )
})

test('dashboard', async ({ page }) => {
  await page.goto('/')
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  // The chart is canvas: never screenshot-stable, and it has its own palette.
  await expect(page).toHaveScreenshot('dashboard.png', { fullPage: true, mask: [canvas] })
})

test('tests', async ({ page }) => {
  await page.goto('/#/tests')
  await expect(page.getByText('2026', { exact: true })).toBeVisible()
  await expect(page).toHaveScreenshot('tests.png', { fullPage: true })
})

test('settings', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.locator('h2')).toBeVisible()
  await expect(page).toHaveScreenshot('settings.png', { fullPage: true })
})
