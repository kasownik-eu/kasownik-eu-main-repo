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

for (const [locale, url, restart] of [
  ['pl', '/pl/gra/', 'Od nowa'],
  ['en', '/en/game/', 'Restart'],
] as const) {
  test(`${locale}: a stroke starts the run; ignoring the game ends it`, async ({ page }) => {
    await page.goto(`http://localhost:3000${url}`)
    const canvas = page.locator('canvas')
    await expect(canvas).toBeVisible()
    await expect(canvas).toHaveAttribute('data-state', 'idle')
    await expect.poll(() => inkedPixels(page)).toBeGreaterThan(1000) // starter track + tram

    const box = (await canvas.boundingBox())!
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y + box.height * 0.8)
    await page.mouse.down()
    for (let i = 1; i <= 20; i++) await page.mouse.move(x + Math.sin(i / 3) * 60, box.y + box.height * 0.8 + i * 6)
    await page.mouse.up()
    await expect(canvas).toHaveAttribute('data-state', 'running')

    // Nothing more is drawn: the train runs out of track and the board pushes it into the top edge
    await expect(canvas).toHaveAttribute('data-state', 'over', { timeout: 30_000 })
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button').click()
    await expect(canvas).toHaveAttribute('data-state', 'idle')
    await expect(canvas).toHaveAttribute('data-score', '0')
    await expect(page.getByRole('button', { name: restart })).toBeVisible()
  })
}
