import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import { build } from 'vite'

import type { Scene } from './game/scene'

// What the board looks like, checked on real pixels, so the renderer can be optimized freely. No page or server is
// involved: the renderer is bundled and run on a blank page
declare const scene: Scene

const SHADE = '#857b6d' // shaded face of a summit
const WAVE = '#cbe8f8'
const TRAM = '#ffdf6b'

let bundle: string
test.beforeAll(async () => {
  const root = process.cwd()
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: { '@': path.join(root, 'src') } },
    build: {
      write: false,
      minify: false,
      lib: { entry: path.join(root, 'tests/e2e/game/scene.ts'), formats: ['iife'], name: 'bundle' },
    },
  })
  const [chunk] = [result].flat().flatMap((r) => ('output' in r ? r.output : []))
  if (chunk?.type !== 'chunk') throw new Error('The scene did not bundle')
  bundle = chunk.code
})

const open = async (page: Page) => {
  await page.setContent('<body></body>')
  await page.addScriptTag({ content: bundle })
  await page.evaluate(() => scene.reset())
}

test('mountains have a relief that hides the train and scrolls with the board', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(
    ([shade, tram]) => {
      scene.draw()
      const before = { shade: scene.count(shade), tram: scene.count(tram) }
      scene.fill('mountain', 2, 3, 6, 6)
      scene.draw()
      const after = { shade: scene.count(shade), tram: scene.count(tram) }
      const still = scene.pixels(90, 200, 100, 100)
      scene.draw()
      const again = scene.pixels(90, 200, 100, 100)
      scene.draw(40)
      const moved = scene.pixels(90, 160, 100, 100)
      const differing = (a: number[]) =>
        a.filter((v, i) => Math.abs(v - still[i]) > 24).length / a.length
      return { before, after, again: differing(again), moved: differing(moved) }
    },
    [SHADE, TRAM],
  )
  expect(result.before.shade).toBeLessThan(50)
  expect(result.after.shade).toBeGreaterThan(2000)
  expect(result.before.tram).toBeGreaterThan(500)
  expect(result.after.tram).toBeLessThan(result.before.tram / 2)
  expect(result.again).toBe(0)
  expect(result.moved).toBeLessThan(0.01)
})

test('a cleared mountain disappears at once, and none is left for the next game', async ({
  page,
}) => {
  await open(page)
  const counts = await page.evaluate(async (shade) => {
    const left = () => scene.count(shade, 0, 0, 200, 600)
    const right = () => scene.count(shade, 200, 0, 200, 600)
    scene.fill('mountain', 0, 3, 10, 4)
    scene.draw()
    const full = [left(), right()]
    // As a respawn does: some tiles of a mountain go
    scene.remove(0, 3, 5, 4)
    scene.draw()
    const half = [left(), right()]
    await scene.reset()
    scene.draw()
    return { full, half, fresh: [left(), right()] }
  }, SHADE)
  expect(counts.full[0]).toBeGreaterThan(1000)
  expect(counts.half[0]).toBeLessThan(100)
  expect(counts.half[1]).toBeGreaterThan(1000)
  expect(Math.max(...counts.fresh)).toBeLessThan(50)
})

test('a mountain leaving at the top stays whole while its upper rows are forgotten', async ({
  page,
}) => {
  await open(page)
  // Sampled beside the track
  const [before, after] = await page.evaluate(() => {
    scene.fill('mountain', 2, 1, 6, 9)
    scene.draw(0)
    scene.draw(150)
    const before = scene.pixels(80, 20, 100, 150)
    scene.prune(150 - 40)
    scene.draw(150)
    return [before, scene.pixels(80, 20, 100, 150)]
  })
  expect(after.filter((v, i) => Math.abs(v - before[i]) > 24).length).toBe(0)
})

test('waves drift over the water only, and stand still when the time does', async ({ page }) => {
  await open(page)
  const result = await page.evaluate((wave) => {
    scene.fill('river', 0, 8, 10, 3)
    scene.draw(0, 0)
    const inside = scene.count(wave, 0, 320, 400, 120)
    // Away from the banks, whose soft edge has the colour of a wave
    const outside = scene.count(wave, 0, 0, 400, 310) + scene.count(wave, 0, 450, 400, 150)
    const first = scene.pixels(0, 320, 150, 120)
    scene.draw(0, 0)
    const same = scene.pixels(0, 320, 150, 120)
    scene.draw(0, 0.5)
    const later = scene.pixels(0, 320, 150, 120)
    const differing = (a: number[]) => a.filter((v, i) => Math.abs(v - first[i]) > 16).length
    return { inside, outside, same: differing(same), later: differing(later) }
  }, WAVE)
  expect(result.inside).toBeGreaterThan(200)
  expect(result.outside).toBeLessThan(20)
  expect(result.same).toBe(0)
  expect(result.later).toBeGreaterThan(200)
})
