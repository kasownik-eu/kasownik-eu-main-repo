import { expect, test } from '@playwright/test'

// Easter egg page: drawing a stroke leaves a track (and the tram) on a canvas that started empty
const inkedPixels = (page: import('@playwright/test').Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let count = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count++
    return count
  })

for (const [locale, url] of [['pl', '/pl/gra/'], ['en', '/en/game/']] as const) {
  test(`${locale}: drawing a stroke puts a track on the canvas`, async ({ page }) => {
    await page.goto(`http://localhost:3000${url}`)
    const canvas = page.locator('canvas')
    await expect(canvas).toBeVisible()
    await expect(canvas).toHaveAttribute('data-has-track', 'false')
    expect(await inkedPixels(page)).toBe(0)

    const box = (await canvas.boundingBox())!
    await page.mouse.move(box.x + 40, box.y + box.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 30; i++)
      await page.mouse.move(box.x + 40 + i * 12, box.y + box.height / 2 + Math.sin(i / 4) * 40)
    await page.mouse.up()

    await expect(canvas).toHaveAttribute('data-has-track', 'true')
    await expect.poll(() => inkedPixels(page)).toBeGreaterThan(2000)

    await page.getByRole('button', { name: /Wyczyść|Clear/ }).click()
    await expect(canvas).toHaveAttribute('data-has-track', 'false')
    await expect.poll(() => inkedPixels(page)).toBe(0)
  })
}
