import { expect, test } from '@playwright/test'
import { begin, demo, fakeBluetooth, open } from './helpers'

declare global { interface Window { rower: { on: boolean; rowing: boolean; writes: number; drop(): void } } }

test('A1 A6: the demo rower plays a mission to the end, and progress survives a reload', async ({ page }) => {
  const errors = await begin(page, 'Amal', '?speed=15')
  await open(page, 'world-emerald')
  await page.getByRole('button', { name: 'Start' }).first().click()
  await demo(page)
  await expect(page.getByRole('heading', { name: 'Well rowed' })).toBeVisible({ timeout: 50_000 })
  await expect(page.getByText('Off the Dock')).toBeVisible()
  await page.getByText('Moderate').click()
  await page.getByLabel('Notes').fill('Lovely water')
  await page.getByLabel('Notes').blur()
  await page.waitForTimeout(200)
  await page.reload()
  await expect(page.getByLabel('Notes')).toHaveValue('Lovely water')
  await open(page, 'world-emerald')
  await expect(page.getByRole('button', { name: 'Start' })).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Row again' })).toBeVisible()
  await open(page, 'history')
  await expect(page.getByRole('button', { name: /First Water/ })).toBeVisible()
  await open(page, 'analytics')
  await expect(page.getByText('Minutes rowed each week')).toBeVisible()
  expect(errors.filter(e => !/WebGL|GPU/i.test(e))).toEqual([])
})

test('the page refuses injected scripts and outside addresses', async ({ page }) => {
  await begin(page)
  const result = await page.evaluate(async () => {
    const s = document.createElement('script')
    s.textContent = 'window.injected = true'
    document.head.append(s)
    const sent = await fetch('https://example.com/?stolen=1').then(() => true, () => false)
    return { ran: 'injected' in window, sent }
  })
  expect(result).toEqual({ ran: false, sent: false })
})

test('A2 A3 A4: a Bluetooth rower drives the boat, drops out, comes back, and is never written to', async ({ page }) => {
  await page.addInitScript(fakeBluetooth)
  await begin(page, 'Amal', '')
  await open(page, 'lab')
  await page.getByRole('button', { name: 'Find a device' }).click()
  await expect(page.getByText('Connected: Test Rower 3000. Receiving strokes.')).toBeVisible()
  await expect(page.locator('[data-metric=strokeRate]')).toContainText('22')
  await expect(page.locator('[data-metric=heartRate]')).toContainText('Not available')
  await expect(page.locator('[data-metric=power]')).toContainText('estimated')
  await expect(page.getByText('Rower Data')).not.toHaveCount(0)

  await open(page, 'worlds-lane')
  await page.getByRole('button', { name: /Row for about/ }).click()
  // No button: the next stroke starts the game.
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'rowing')
  await expect.poll(async () => Number(await page.locator('main').getAttribute('data-progress'))).toBeGreaterThan(0.01)
  await page.evaluate(() => window.rower.drop())
  await expect(page.getByRole('dialog', { name: 'Connection lost' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeDisabled()
  await page.evaluate(() => { window.rower.on = true })
  await expect(page.getByText('The rower is back')).toBeVisible({ timeout: 8000 })
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'rowing')
  expect(await page.evaluate(() => window.rower.writes)).toBe(0)
})

test('A7: stopping early keeps the row, its XP and the checkpoint', async ({ page }) => {
  await begin(page)
  await open(page, 'world-emerald')
  await page.getByRole('button', { name: 'Start' }).first().click()
  await demo(page)
  await expect.poll(async () => Number(await page.locator('main').getAttribute('data-progress')), { timeout: 30_000 }).toBeGreaterThan(0.45) // the first checkpoint is at 41 %
  await page.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('heading', { name: 'Good row' })).toBeVisible()
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible()
  await open(page, 'world-emerald')
  await expect(page.getByRole('button', { name: /Continue from \d+ %/ })).toBeVisible()
})

test('keyboard: stroke rate steers the boat, Space pauses and resumes', async ({ page }) => {
  await begin(page)
  await open(page, 'worlds-lane')
  await page.getByRole('button', { name: /Row for about/ }).click()
  await demo(page)
  const main = page.locator('main')
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
  await expect(main).toHaveAttribute('data-lane', '2')
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown')
  await expect(main).toHaveAttribute('data-lane', '0')
  await page.keyboard.press('ArrowRight')
  await expect(main).toHaveAttribute('data-lane', '1')
  await page.keyboard.press('Space')
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(main).toHaveAttribute('data-phase', 'rowing')
})

test('ghost race, exploring, recovery and skills all start and save', async ({ page }) => {
  await begin(page)
  for (const [route, button] of [['worlds-explore', /Set out/], ['worlds-recovery', /Set out/], ['skills', 'Start']] as const) {
    await open(page, route)
    await page.getByRole('button', { name: button }).first().click()
    if (route === 'worlds-explore') await demo(page)
    else await page.getByRole('button', { name: 'Start', exact: true }).click()
    await expect(page.locator('main')).toHaveAttribute('data-phase', 'rowing')
    await page.waitForTimeout(route === 'worlds-explore' ? 7000 : 1200)
    await page.getByRole('button', { name: 'Stop and save' }).click()
    await expect(page).toHaveURL(/results-/)
  }
  await open(page, 'ghost')
  await page.getByRole('button', { name: 'Race' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText(/(Ahead of|Behind) ghost/)).toBeVisible()
})

test('the demo rower can be rowed by hand, one tap per stroke', async ({ page }) => {
  await begin(page, 'Amal', '')
  await open(page, 'connect')
  await page.getByRole('button', { name: 'Use the demo rower' }).click()
  await page.getByText('I tap each stroke').click()
  await open(page, 'worlds-lane')
  await page.getByRole('button', { name: /Row for about/ }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  for (let i = 0; i < 5; i++) {
    await (i % 2 ? page.keyboard.press('Enter') : page.getByRole('button', { name: 'Stroke' }).dispatchEvent('pointerdown'))
    await page.waitForTimeout(1500)
  }
  expect(Number(await page.locator('main').getAttribute('data-progress'))).toBeGreaterThan(0.004)
  await expect(page.locator('[data-metric=strokeRate]')).toContainText(/3\d|4\d/)
})

test('the knob test guides the player and gives a clear answer', async ({ page }) => {
  await page.addInitScript(fakeBluetooth)
  const errors = await begin(page)
  await open(page, 'connect')
  await page.getByRole('button', { name: 'Connect a rower', exact: true }).click()
  await page.getByRole('button', { name: 'Start the knob test' }).click()
  for (const step of ['Lowest', 'Middle', 'Highest', 'Lowest again']) await expect(page.locator('[data-step]')).toHaveText(step, { timeout: 15_000 })
  await expect(page.getByText('Your rower does not send the knob')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Copy the result' })).toBeVisible()
  expect(errors).toEqual([])
})

test('sound: the coach and nature can be heard while setting them, and one press silences a row', async ({ page }) => {
  await page.addInitScript(() => {
    const started: number[] = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) { started.push(this.buffer?.duration ?? 0); return start.apply(this, a) }
    Object.assign(window, { started })
  })
  const errors = await begin(page)
  const heard = () => page.evaluate(() => (window as unknown as { started: number[] }).started.splice(0))
  /** Nature is cut from a five second noise; a recording has a length of its own. */
  const voice = (list: number[]) => list.filter(d => d > 0.8 && d !== 5)
  await open(page, 'sound')
  await heard()
  await page.getByRole('button', { name: 'Hear the coach' }).click()
  await expect.poll(async () => voice(await heard()).length).toBe(1)
  await page.getByText('Calm, a man').click()
  await expect.poll(async () => voice(await heard()).length).toBe(1)
  await page.getByRole('button', { name: 'Hear wind' }).click()
  await expect.poll(async () => (await heard()).includes(5)).toBe(true)
  await page.getByLabel('Coach volume').fill('0.3')
  await expect(page.getByText('30 %')).toBeVisible()
  await page.getByText('Turn off for complete silence').click()
  await expect(page.getByRole('button', { name: 'Hear the coach' })).toBeDisabled()
  await page.getByText('Everything is silent').click()
  await expect.poll(async () => (await heard()).includes(5)).toBe(true)
  await page.reload()
  await expect(page.getByLabel('Coach volume')).toHaveValue('0.3')

  await open(page, 'worlds-lane')
  await page.getByRole('button', { name: /Row for about/ }).click()
  await demo(page)
  await page.getByRole('button', { name: 'Turn sound off' }).click()
  await page.keyboard.press('KeyM')
  await expect(page.getByRole('button', { name: 'Turn sound off' })).toBeVisible()
  await expect.poll(async () => voice(await heard()).length, { timeout: 20_000 }).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('Lantern Quest: choose a role, travel with a companion, bring lights home', async ({ page }) => {
  const errors = await begin(page, 'Amal', '?speed=12')
  await open(page, 'quest')
  await page.getByRole('button', { name: 'Be a Scout' }).click()
  await page.getByRole('button', { name: 'Set out', exact: true }).click()
  await demo(page)
  await expect(page.getByText(/^Idris:/)).toBeVisible()
  await expect(page.locator('[data-quest]')).toContainText('/8')
  await expect(page.getByText(/lights for the harbour/)).toBeVisible({ timeout: 50_000 })
  await page.getByRole('button', { name: 'Back to the harbour' }).click()
  await expect(page.getByRole('heading', { name: 'The Bread Run' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the submarine and the glider follow the same strokes', async ({ page }) => {
  const errors = await begin(page)
  for (const [route, go] of [['realm-deep', /Dive in/], ['realm-sky', /Take off/]] as const) {
    await open(page, route)
    await page.getByRole('button', { name: go }).first().click()
    if (route === 'realm-deep') await demo(page)
    else await page.getByRole('button', { name: 'Start', exact: true }).click()
    const main = page.locator('main')
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    await expect(main).toHaveAttribute('data-lane', '2')
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
    // Rides shorter than five seconds are not kept.
    await expect.poll(async () => Number(await main.getAttribute('data-progress'))).toBeGreaterThan(0.04)
    await page.getByRole('button', { name: 'Stop and save' }).click()
    await expect(page).toHaveURL(/results-/)
  }
  expect(errors).toEqual([])
})

test('How it’s made: the slider sends a stroke through the real code', async ({ page }) => {
  await begin(page)
  await open(page, 'news')
  await page.getByRole('button', { name: 'How it’s made' }).click()
  await expect(page.getByText('Middle ✓')).toBeVisible()
  await page.getByLabel('Strokes a minute').fill('29')
  await expect(page.getByText('Right ✓')).toBeVisible()
  await page.getByLabel('Strokes a minute').fill('19')
  await expect(page.getByText('Left ✓')).toBeVisible()
  await page.getByRole('button', { name: /^Content/ }).click()
  await expect(page.getByText('The easiest place to make a change.')).toBeVisible()
})

test('avatar: a new look is kept and shown', async ({ page }) => {
  const errors = await begin(page)
  await page.getByRole('button', { name: 'Avatar', exact: true }).click()
  await page.getByText('Turban', { exact: true }).click()
  await page.getByRole('button', { name: 'Cocoa' }).click()
  await page.getByRole('tab', { name: 'Extras' }).click()
  await page.getByText('Sunglasses').click()
  await page.getByRole('button', { name: 'Surprise me' }).click()
  await page.getByRole('tab', { name: 'Head' }).click()
  await page.getByText('Curly hair').click()
  await page.waitForTimeout(200)
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Curly hair' })).toBeChecked()
  expect(errors).toEqual([])
})
