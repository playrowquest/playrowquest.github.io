import { expect, test } from '@playwright/test'
import { begin, demo, open } from './helpers'

const SIZES = [[360, 640], [780, 360], [744, 1133], [820, 1180], [1180, 820], [1366, 1024], [1440, 900]] as const
const ROUTES = ['menu', 'campaign', 'world-emerald', 'worlds-lane', 'skills', 'ghost', 'connect', 'lab', 'profile', 'badges', 'boathouse', 'history', 'analytics', 'sound', 'access', 'data', 'guide', 'avatar', 'news', 'making', 'quest', 'realm-deep', 'realm-sky']

for (const [width, height] of SIZES) {
  test(`A11: every screen fits ${width}x${height}, also with the largest text`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors = await begin(page)
    for (const scale of ['Standard', 'Largest']) {
      await open(page, 'access')
      await page.getByText(scale, { exact: true }).click()
      for (const route of ROUTES) {
        await open(page, route)
        await page.waitForTimeout(80)
        const over = await page.evaluate(() => [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.right > innerWidth + 1 && !e.closest('svg, .overflow-auto, .overflow-hidden, .sr-only') }).slice(0, 3).map(e => e.outerHTML.slice(0, 140)))
        expect(over, `${route} at ${scale}`).toEqual([])
      }
    }
    expect(errors).toEqual([])
  })

  test(`play controls stay reachable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await begin(page)
    await open(page, 'worlds-lane')
    await page.getByRole('button', { name: /Row for about/ }).click()
    await demo(page)
    const boxes = []
    for (const name of ['Pause', 'Stop and save', 'Turn sound off', 'Slower strokes', 'Quicker strokes']) {
      const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(44); expect(b.height).toBeGreaterThanOrEqual(44)
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width)
      expect(b.y + b.height).toBeLessThanOrEqual(height)
      boxes.push(b)
    }
    const rate = (await page.locator('[data-metric=strokeRate]').boundingBox())!, heart = (await page.locator('[data-metric=heartRate]').boundingBox())!
    expect(heart.x + heart.width).toBeLessThanOrEqual(width)
    const score = (await page.locator('[data-score]').boundingBox())!
    expect(score.x + score.width).toBeLessThanOrEqual(width)
    for (const b of boxes.slice(0, 3)) expect(b.x + b.width).toBeLessThanOrEqual(score.x)
    const overlap = (a: typeof rate, b: typeof rate) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    for (const b of boxes) { expect(overlap(b, rate)).toBe(false); expect(overlap(b, heart)).toBe(false) }
    await page.screenshot({ path: `test-results/play-${width}x${height}.png` })
  })
}

test('touch: tapping a side of the water changes lane, even while another finger rests on the screen', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true })).newPage()
  await begin(page, 'Amal', '?speed=8')
  await open(page, 'worlds-lane')
  await page.getByText('By hand').click()
  await page.getByRole('button', { name: /Row for about/ }).click()
  await demo(page)
  const cdp = await page.context().newCDPSession(page)
  const main = page.locator('main')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 330, id: 1 }] })
  await expect(main).toHaveAttribute('data-lane', '0')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 330, id: 1 }, { x: 330, y: 330, id: 2 }] })
  await expect(main).toHaveAttribute('data-lane', '1')
})

test('data can be deleted, and the app starts fresh', async ({ page }) => {
  await begin(page)
  await open(page, 'data')
  await page.getByRole('button', { name: 'Delete all data' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByLabel('What should we call you?')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('What should we call you?')).toBeVisible()
})

test('opens offline after the first visit', async ({ page, context }) => {
  await begin(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'RowQuest' })).toBeVisible()
})
