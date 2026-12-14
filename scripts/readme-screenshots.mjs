// Regenerates the README screenshots into docs/img/.
// Usage: pnpm build && pnpm preview --port 5199, then in another shell:
//   node scripts/readme-screenshots.mjs
// Needs Playwright browsers and ImageMagick (magick) for the phone montage.
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const BASE = process.env.BASE ?? 'http://localhost:5199/sthenos/'
const OUT = 'docs/img'

const PROFILE = { name: 'Alex Rivera', gender: 'M', dob: '1981-06-12', email: '' }

const metric = (reps) => ({ reps, version: 'c' })
const t = (date, pullup, pushup, squats, vups, burpees, cooper) => ({
  date,
  pullup: metric(pullup),
  pushup: metric(pushup),
  squats: metric(squats),
  vups: metric(vups),
  burpees: metric(burpees),
  cooper,
})

// Fixed dates so screenshots never depend on today.
const TESTS = [
  t('2025-03-14', 10, 18, 35, 22, 12, 4.5),
  t('2025-05-02', 11, 20, 38, 24, 13, 4.8),
  t('2025-06-20', 12, 21, 40, 26, 14, 5),
  t('2025-08-08', 13, 22, 42, 28, 15, 5.2),
  t('2025-09-26', 14, 23, 44, 30, 16, 5.3),
  t('2025-11-14', 15, 24, 46, 32, 17, 5.5),
  t('2026-01-09', 17, 25, 48, 34, 18, 5.6),
  t('2026-03-06', 19, 26, 50, 36, 19, 5.8),
]

const seed = (page) =>
  page.addInitScript(
    ({ profile, tests }) => {
      localStorage.setItem('user_profile_v1', JSON.stringify(profile))
      localStorage.setItem('user_tests_v1', JSON.stringify(tests))
      localStorage.setItem('user_theme_v1', 'light')
    },
    { profile: PROFILE, tests: TESTS },
  )

const settle = async (page) => {
  const canvas = page.locator('canvas').first()
  if (await canvas.count()) await canvas.waitFor({ state: 'visible' })
  await page.waitForTimeout(2000)
}

const browser = await chromium.launch()
const latest = TESTS.length - 1

const desktop = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
})

for (const [name, path] of [
  ['v3-dashboard', '#/'],
  ['v3-test', `#/exercise/${latest}`],
]) {
  const page = await desktop.newPage()
  await seed(page)
  await page.goto(BASE + path)
  await settle(page)
  // Grow the viewport to the page height: a fullPage screenshot resizes the
  // canvas mid-animation and captures an empty chart.
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.setViewportSize({ width: 1280, height })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  await page.close()
}

const chartCard = await desktop.newPage()
await seed(chartCard)
await chartCard.goto(BASE + '#/')
await settle(chartCard)
await chartCard
  .locator('h2', { hasText: 'Performance Trend' })
  .locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]')
  .screenshot({ path: `${OUT}/v3-chart.png` })
await chartCard.close()

const phones = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
const frames = []

for (const path of ['#/', `#/exercise/${latest}`, `#/exercise/${latest}/edit`]) {
  const page = await phones.newPage()
  await seed(page)
  await page.goto(BASE + path)
  await settle(page)
  const file = join(mkdtempSync(join(tmpdir(), 'sthenos-shots-')), 'frame.png')
  await page.screenshot({ path: file })
  frames.push(file)
  await page.close()
}

await browser.close()

execFileSync('magick', [
  'montage',
  ...frames,
  '-tile',
  '3x1',
  '-geometry',
  '+8+0',
  '-background',
  '#e5e7eb',
  `${OUT}/v3-mobile.png`,
])
