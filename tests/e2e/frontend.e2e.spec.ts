import { expect, test } from '@playwright/test'

// Runs against `next dev` (playwright.config.ts) with the operators in data/
test.describe('Frontend', () => {
  test('the root opens the Polish home page and its search finds a city', async ({ page }) => {
    await page.goto('http://localhost:3000/')
    await expect(page).toHaveURL(/\/pl\/$/)
    await expect(page.locator('h1').first()).toHaveText('Bilety krok po kroku')

    await page
      .getByRole('combobox', { name: 'Wpisz miasto lub przewoźnika' })
      .first()
      .fill('katowic')
    await page.getByRole('option', { name: /Katowice/ }).click()
    await expect(page).toHaveURL(/\/pl\/polska\/slaskie\/katowice\/$/)
  })

  test('the header search opens a dialog and picks a result with the keyboard', async ({
    page,
  }) => {
    await page.goto('http://localhost:3000/pl/miasta/')
    await page.locator('header').getByRole('button', { name: 'Szukaj' }).click()
    const dialog = page.getByRole('dialog', { name: 'Wyszukiwarka' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('combobox').fill('jaworzn')
    await expect(dialog.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/pl\/polska\/(operator\/[a-z0-9-]+|[a-z-]+\/[a-z0-9_-]+)\/$/)
  })

  test('the list page search also filters the list', async ({ page }) => {
    await page.goto('http://localhost:3000/pl/przewoznicy/')
    await page.getByRole('combobox', { name: 'Wpisz miasto lub przewoźnika' }).fill('jaworzn')
    await expect(page.getByText('Znaleziono: 2 przewoźników')).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: /Jaworznie/ })).toBeVisible()
  })

  test('a city shows its primary operator and switches language', async ({ page }) => {
    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    await expect(page.locator('h1').first()).toHaveText('Katowice')
    await expect(page.getByText('20 minut').first()).toBeVisible()

    await page.locator('nav a[lang=en]').click()
    await expect(page).toHaveURL(/\/en\/poland\/silesia\/katowice\/$/)
    await expect(page.locator('h1').first()).toHaveText('Katowice')
  })

  test('a city of two operators asks whose vehicle it is before any price', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const [path, first, second] of [
      ['pl/polska/slaskie/katowice', 'ZTM GZM', 'PKM Jaworzno'],
      ['pl/polska/slaskie/jaworzno', 'PKM Jaworzno', /ZTM GZM.*220/],
    ]) {
      await page.goto(`http://localhost:3000/${path}/`)
      const header = page.locator('#operators')
      await expect(header).toContainText('bilet jednego jest nieważny u drugiego')
      const choices = header.getByRole('list', { name: /Czyja to linia/ })
      await expect(choices.getByRole('listitem')).toHaveCount(2)
      await expect(choices.getByRole('listitem').nth(0)).toContainText(first)
      await expect(choices.getByRole('listitem').nth(1)).toContainText(second)
      await expect(choices.getByRole('listitem').nth(1)).toBeInViewport({ ratio: 1 })
      await expect(header.getByText(/\d,\d\d\szł/).first()).toBeInViewport({ ratio: 1 })
    }

    // The second operator's answers are one tap away, its whole price list two
    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    await page.locator('#operators a[href="#operator-pkm-jaworzno"]').click()
    const column = page.getByRole('region', { name: 'PKM Jaworzno' })
    await expect(column).toBeFocused()
    await expect(column.getByText('4,00 zł')).toBeInViewport()
    await column.getByRole('link', { name: /Wszystkie bilety i ceny/ }).click()
    await expect(page).toHaveURL(/\/pl\/polska\/operator\/pkm-jaworzno\/#tickets$/)
    await expect(page.locator('#tickets')).toBeInViewport()
  })

  test('a small phone in a shared city shows a whole price first, and each operator’s own phone number and way to pay', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('http://localhost:3000/pl/polska/pomorskie/sopot/')
    const first = page.locator('#operator-zkm-gdynia')
    await expect(first.getByText(/\d,\d\d\szł/).first()).toBeInViewport({ ratio: 1 })

    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    const gzm = page.locator('#operator-ztm-gzm')
    const pkm = page.locator('#operator-pkm-jaworzno')
    await expect(gzm).toContainText('Kierowca nie sprzedaje biletów')
    await expect(pkm).toContainText('u kierowcy, gotówką lub kartą')
    const calls = [gzm, pkm].map((column) => column.locator('a[href^="tel:"]'))
    for (const call of calls) await expect(call).toHaveCount(1)
    expect(await calls[0].getAttribute('href')).not.toBe(await calls[1].getAttribute('href'))
    // Halved prices are no use without the document that proves the right to them
    await expect(gzm.getByText('Emeryci od 60 lat')).toBeVisible()
    await expect(gzm).toContainText('legitymację emeryta-rencisty')
  })

  test('Back closes the ticket steps popup instead of leaving the page', async ({ page }) => {
    const city = /\/pl\/polska\/slaskie\/katowice\/$/
    await page.goto('http://localhost:3000/pl/miasta/')
    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    const trigger = page.getByRole('button', { name: 'Pokaż krok po kroku' }).first()
    const dialog = page.getByRole('dialog')
    // Lost on a full reload
    await page.evaluate(() => Object.assign(window, { notReloaded: true }))

    await trigger.click()
    await expect(dialog).toBeVisible()
    await page.goBack()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(city)

    await page.goForward()
    await expect(page).toHaveURL(city)

    // Closing from inside the popup leaves no extra history entry behind, also after Forward
    await trigger.click()
    await dialog.getByRole('button', { name: 'Zamknij' }).click()
    await expect(dialog).toBeHidden()
    expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true)
    await page.goBack()
    await expect(page).toHaveURL(/\/pl\/miasta\/$/)
  })

  test('the jump navigation leads to the prices, and Back still only closes the popup', async ({
    page,
  }) => {
    await page.goto('http://localhost:3000/pl/polska/operator/ztm-gzm/')
    await page.evaluate(() => Object.assign(window, { notReloaded: true }))
    const nav = page.getByRole('navigation', { name: 'Na tej stronie' })
    const prices = nav.getByRole('link', { name: 'Ceny' })

    await prices.click()
    await expect(page).toHaveURL(/#tickets$/)
    await expect(prices).toHaveAttribute('aria-current', 'location')
    // The bar stays at the top and does not cover the heading
    await expect(nav).toBeInViewport()
    const bar = (await nav.boundingBox())!
    const heading = (await page.getByRole('heading', { name: 'Bilety i cennik' }).boundingBox())!
    expect(bar.y).toBeLessThan(1)
    expect(heading.y).toBeGreaterThanOrEqual(bar.y + bar.height)

    // The history entry of a jump link has the router's state, so the popup's Back and Forward do not reload the page
    const dialog = page.getByRole('dialog')
    await page.getByRole('button', { name: 'Pokaż krok po kroku' }).first().click()
    await expect(dialog).toBeVisible()
    await page.goBack()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/#tickets$/)
    await page.goForward()
    await page.goBack()
    expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true)
  })

  for (const path of ['pl/polska/operator/ztm-warszawa', 'en/poland/lesser-poland/krakow'])
    test(`a phone shows prices, payment and validation before anything else: ${path}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`http://localhost:3000/${path}/`)
      const main = page.locator('main')
      await expect(main.getByText(/^(PLN\s)?\d+[.,]\d\d(\szł)?$/).first()).toBeInViewport({
        ratio: 1,
      })
      await expect(main.getByRole('heading', { level: 2 }).nth(1)).toBeInViewport({ ratio: 1 })

      // The link leads to the instruction, and focus goes with it
      await main
        .getByRole('link', { name: /^(Kasowanie krok po kroku|Validating, step by step)$/ })
        .click()
      await expect(page).toHaveURL(/#validate-single-1$/)
      await expect(page.locator('#validate-single-1')).toBeInViewport()
      await expect(page.locator('#validate-single-1')).toBeFocused()
    })

  test('a link into a closed ticket tab opens the tab and takes the focus there', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://localhost:3000/pl/polska/operator/ztm-warszawa/')
    const single = page.getByRole('tab', { name: 'Jednorazowe' })
    await page.getByRole('tab', { name: 'Długookresowe' }).click()
    await expect(single).toHaveAttribute('aria-selected', 'false')

    await page.getByRole('link', { name: 'Kasowanie krok po kroku' }).click()
    await expect(single).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('#validate-single-1')).toBeInViewport()
    await expect(page.locator('#validate-single-1')).toBeFocused()
  })

  test('on a phone a long price list links to its instruction, whose steps unfold in the card', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://localhost:3000/pl/polska/operator/zditm-lublin/')
    await page.getByRole('tab', { name: 'Długookresowe' }).click()
    const panel = page.getByRole('tabpanel', { name: 'Długookresowe' })

    await panel.getByRole('link', { name: 'Jak skasować bilet' }).first().click()
    const instruction = panel.getByRole('region', { name: /^Jak skasować bilet/ }).first()
    await expect(instruction).toBeInViewport()
    const [card, app] = await instruction
      .getByRole('button', { name: /^(Karta Lubika|Aplikacja)$/ })
      .all()
    await expect(card).toHaveAttribute('aria-pressed', 'true')

    const steps = instruction.getByRole('listitem')
    const show = instruction.getByRole('button', { name: 'Pokaż krok po kroku' })
    await show.click()
    await expect(steps.first()).toBeVisible()
    const cardSteps = await steps.allTextContents()

    // Another form has its own steps, closed until asked for
    await app.click()
    await expect(steps).toHaveCount(0)
    await show.click()
    await expect(steps.first()).toBeVisible()
    expect(await steps.allTextContents()).not.toEqual(cardSteps)
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('the price list shows notes and does not merge ways to pay', async ({ page }) => {
    await page.goto('http://localhost:3000/pl/polska/operator/ztm-gzm/')
    await expect(
      page
        .getByText('Na bilecie ulgowym wszystkie osoby z grupy muszą mieć prawo do ulgi.')
        .first(),
    ).toBeVisible()

    await page.getByRole('button', { name: /^Płatność kartą/ }).click()
    const flow = page.getByRole('heading', { name: 'Karta lub telefon: Start/Stop' }).locator('..')
    await expect(flow).toBeVisible()
    await expect(flow.getByRole('listitem').first()).toContainText('1')
    await expect(flow.getByRole('listitem')).toHaveCount(4)
  })
})
