import { expect, test, type Page } from '@playwright/test'

// Easter egg page: the canvas shows a starter track from the start; the first stroke starts the run
const inkedPixels = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    // The board is white; count everything else (track, tram, coins)
    let count = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) count++
    return count
  })

for (const [locale, url, restart, play, keepPlaying, playAgain] of [
  ['pl', '/pl/gra/', 'Od nowa', 'Graj', 'Graj dalej', 'Zagraj jeszcze raz'],
  ['en', '/en/game/', 'Restart', 'Play', 'Keep playing', 'Play again'],
] as const) {
  test(`${locale}: a stroke starts the run; ignoring the game costs all lives`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.goto(`http://localhost:3000${url}`)
    await page.getByRole('button', { name: play, exact: true }).click()
    const canvas = page.locator('canvas')
    await expect(canvas).toBeVisible()
    await expect(canvas).toHaveAttribute('data-state', 'idle')
    await expect.poll(() => inkedPixels(page)).toBeGreaterThan(1000) // starter track + tram

    // Three lives: a stroke starts each round, then nothing more is drawn, so the train runs out of track and the
    // board pushes it into the top edge
    for (const left of [2, 1, 0]) {
      const box = (await canvas.boundingBox())!
      const x = box.x + box.width / 2
      await page.mouse.move(x, box.y + box.height * 0.8)
      await page.mouse.down()
      for (let i = 1; i <= 20; i++)
        await page.mouse.move(x + Math.sin(i / 3) * 60, box.y + box.height * 0.8 + i * 6)
      await page.mouse.up()
      // No check for the transient 'running' state: the run can end before a poll sees it. Losing a life
      // proves the stroke started the run
      await expect(canvas).toHaveAttribute('data-lives', String(left), { timeout: 30_000 })
      if (!left) break
      await expect(canvas).toHaveAttribute('data-state', 'dead')
      const again = page.getByRole('button', { name: keepPlaying })
      await again.click()
      await expect(again).toBeHidden()
      await expect(canvas).toHaveAttribute('data-state', 'idle')
    }

    await expect(canvas).toHaveAttribute('data-state', 'over')
    await page.getByRole('button', { name: playAgain }).click()
    await expect(canvas).toHaveAttribute('data-state', 'idle')
    await expect(canvas).toHaveAttribute('data-score', '0')
    await expect(canvas).toHaveAttribute('data-lives', '3')
    await expect(page.getByRole('button', { name: restart })).toBeVisible()
  })
}

test('the Konami code opens the game', async ({ page }) => {
  await page.goto('http://localhost:3000/en/')
  await page.waitForLoadState('networkidle')
  for (const key of 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(
    ' ',
  ))
    await page.keyboard.press(key)
  await expect(page).toHaveURL(/\/en\/game\/$/)
})

test('5 clicks on the footer platform open the game', async ({ page }) => {
  await page.goto('http://localhost:3000/pl/')
  await page.waitForLoadState('networkidle')
  await page.locator('[data-platform]').click({ clickCount: 5, delay: 20 })
  await expect(page).toHaveURL(/\/pl\/gra\/$/)
})

test('the 404 page opens the game', async ({ page }) => {
  await page.goto('http://localhost:3000/nie-ma-takiej-strony/')
  await page.getByRole('button', { name: 'Graj', exact: true }).click()
  await expect(page.locator('canvas')).toBeVisible()
})
