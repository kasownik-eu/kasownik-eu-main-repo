import { expect, test, type Page } from '@playwright/test'

// A shared city's page answers taps only once React runs (the dev server is slow at it), which is when the operator not
// shown becomes findable
const openSharedCity = async (page: Page, path: string) => {
  await page.goto(`http://localhost:3000${path}`)
  await expect(page.locator('[data-operator][hidden="until-found"]').first()).toBeAttached()
}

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

  // A phone with the browser's own bars on the screen
  const phone = { width: 390, height: 664 }

  test('a city with a main operator starts with its prices, under the lines that are an exception', async ({
    page,
  }) => {
    await page.setViewportSize(phone)
    for (const [path, main, exception, rule] of [
      ['slaskie/katowice', 'ZTM GZM', 'Linie A E J to PKM Jaworzno', 'ZTM GZM jest tam nieważny'],
      [
        'slaskie/jaworzno',
        'PKM Jaworzno',
        'Linia 220 to ZTM GZM',
        'PKM Jaworzno jest tam nieważny',
      ],
      [
        'pomorskie/gdansk',
        'ZTM Gdańsk',
        'Linie G 31 to ZKM Gdynia',
        'Na liniach 171 i N1: bilet dow',
      ],
    ]) {
      await page.goto(`http://localhost:3000/pl/polska/${path}/`)
      const card = page.getByRole('region', { name: main, exact: true })
      await expect(card).toContainText('Główny przewoźnik w mieście')
      const other = card.getByRole('link', { name: exception })
      await expect(other).toContainText(rule)
      await expect(other).toBeInViewport({ ratio: 1 })
      await expect(card.getByText(/\d,\d\d\szł/).first()).toBeInViewport({ ratio: 1 })
    }

    // The second operator's answers are one tap away, its whole price list two, on the same page
    await openSharedCity(page, '/pl/polska/slaskie/katowice/')
    const column = page.getByRole('region', { name: 'PKM Jaworzno', exact: true })
    await expect(column).toBeHidden()
    await page.getByRole('link', { name: 'Linie A E J to PKM Jaworzno' }).click()
    await expect(column).toBeFocused()
    // Not valid in most vehicles of the city: said again from this side, with the reason and the way back
    await expect(
      column.getByRole('link', { name: 'Pozostałe linie miejskie to ZTM GZM' }),
    ).toContainText('jak jazdę bez biletu')
    await expect(column.getByText('4,00 zł')).toBeInViewport()
    await expect(page.locator('#operator-ztm-gzm')).toBeHidden()
    await column.getByRole('link', { name: /Wszystkie bilety i ceny/ }).click()
    await expect(page).toHaveURL(/\/katowice\/#tickets-pkm-jaworzno$/)
    const prices = page.getByRole('region', { name: 'Bilety i cennik PKM Jaworzno' })
    await expect(prices).toBeInViewport()
    await expect(prices.getByRole('listitem').filter({ hasText: 'trzy i więcej' })).toContainText(
      '5,00 zł',
    )
    // Nothing of the other operator is left where it could be read as this one's
    await expect(page.getByRole('heading', { level: 2, name: 'ZTM GZM' })).toHaveCount(0)
  })

  test('a city without a main operator tells whose ticket the trip needs, and marks nobody until the reader chooses', async ({
    page,
  }) => {
    await page.setViewportSize(phone)
    await openSharedCity(page, '/pl/polska/pomorskie/sopot/')
    const header = page.locator('#operators')
    await expect(header).toContainText('Czyj bilet kupić? Tylko po Sopocie: bilet dowolnego z nich')
    // N1 is run together: on nobody's list
    await expect(header).toContainText('N1 wspólne: bilet dowolnego z nich')
    const zkm = page.getByRole('region', { name: 'ZKM Gdynia', exact: true })
    const ztm = page.getByRole('region', { name: 'ZTM Gdańsk', exact: true })
    await expect(zkm.getByRole('link').first()).toContainText('Linie: pozostałe miejskie')
    await expect(ztm.getByRole('link').first()).toContainText('Linie: 117 122 143')
    // The first price of both, on the first screen
    for (const operator of [zkm, ztm])
      await expect(operator.getByText('4,80 zł').first()).toBeInViewport({ ratio: 1 })
    await expect(page.locator('main [aria-current="true"]')).toHaveCount(0)
    await expect(zkm.getByText('Płatność')).toBeHidden()

    await ztm.getByRole('link').first().click()
    await expect(ztm).toBeFocused()
    await expect(ztm.getByText('Płatność')).toBeVisible()
    await expect(zkm.getByText('Płatność')).toBeHidden()
    await expect(page.getByRole('region', { name: 'Bilety i cennik ZTM Gdańsk' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Bilety i cennik ZKM Gdynia' })).toBeHidden()

    // The router writes the URL after the switch: Back before that would leave the page
    await expect(page).toHaveURL(/#operator-ztm-gdansk$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/sopot\/$/)
    await expect(page.locator('main [aria-current="true"]')).toHaveCount(0)

    // Whoever scrolls on without choosing sees in the bar whose prices they have come to
    const bar = page.getByRole('list', { name: 'Czyje ceny i instrukcje widzisz' })
    await page
      .getByRole('region', { name: 'Bilety i cennik ZKM Gdynia' })
      .evaluate((e) => e.scrollIntoView())
    await expect(bar.getByRole('link', { name: 'ZKM Gdynia' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    // A link to one of them does not skip the rule for the trip
    await page.goto('http://localhost:3000/pl/')
    await page.goto('http://localhost:3000/pl/polska/pomorskie/sopot/#operator-ztm-gdansk')
    await expect(ztm.getByText('Płatność')).toBeVisible()
    await expect(header.getByText('Czyj bilet kupić?')).toBeInViewport({ ratio: 1 })
  })

  test('comparing two operators keeps the kind of ticket open', async ({ page }) => {
    await openSharedCity(page, '/pl/polska/pomorskie/sopot/#tickets')
    const prices = (name: string) => page.getByRole('region', { name: `Bilety i cennik ${name}` })
    await prices('ZKM Gdynia').getByRole('tab', { name: 'Długookresowe' }).click()
    await page
      .getByRole('list', { name: 'Czyje ceny i instrukcje widzisz' })
      .getByRole('link', { name: 'ZTM Gdańsk' })
      .click()
    await expect(prices('ZTM Gdańsk').getByRole('tab', { name: 'Długookresowe' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('the bar of a shared city switches the operator without leaving the section, and Back undoes it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openSharedCity(page, '/pl/polska/slaskie/katowice/')
    const nav = page.getByRole('navigation', { name: 'Na tej stronie' })
    const operators = nav.getByRole('list', { name: 'Czyje ceny i instrukcje widzisz' })
    const gzm = operators.getByRole('link', { name: 'ZTM GZM' })
    const pkm = operators.getByRole('link', { name: 'PKM Jaworzno' })
    const pricesOf = (name: string) =>
      page.getByRole('heading', { level: 2, name: `Bilety i cennik ${name}` })

    await expect(gzm).toHaveAttribute('aria-current', 'true')
    await nav.getByRole('link', { name: 'ZTM GZM: Ceny' }).click()
    await expect(pricesOf('ZTM GZM')).toBeInViewport()

    await pkm.click()
    await expect(page).toHaveURL(/#tickets-pkm-jaworzno$/)
    await expect(pkm).toHaveAttribute('aria-current', 'true')
    await expect(gzm).not.toHaveAttribute('aria-current')
    await expect(pricesOf('PKM Jaworzno')).toBeInViewport()
    await expect(page.locator('#tickets-pkm-jaworzno')).toBeFocused()
    await expect(pricesOf('ZTM GZM')).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'PKM Jaworzno: Ceny' })).toBeVisible()

    await page.goBack()
    await expect(gzm).toHaveAttribute('aria-current', 'true')
    await expect(pricesOf('ZTM GZM')).toBeInViewport()
  })

  test('a link to another operator of a shared city opens the page with it', async ({ page }) => {
    // Typed or shared
    await openSharedCity(page, '/pl/polska/slaskie/katowice/#tickets-pkm-jaworzno')
    const prices = page.getByRole('region', { name: 'Bilety i cennik PKM Jaworzno' })
    await expect(prices).toBeInViewport()
    // Back closes the popup and does not bring the first operator back
    await prices.getByRole('button', { name: 'Pokaż krok po kroku' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(prices).toBeVisible()

    // From the operator's own page, on a phone, where only the chosen column is shown
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://localhost:3000/pl/polska/operator/pkm-jaworzno/')
    await expect(page.locator('main')).toContainText(
      'Bilet PKM Jaworzno w pojazdach ZTM GZM: nieważny',
    )
    await page.locator('#cities').getByRole('link', { name: 'Katowice też ZTM GZM' }).click()
    await expect(page.locator('#operator-pkm-jaworzno').getByText('4,00 zł')).toBeInViewport()
    await expect(page.locator('#operator-ztm-gzm')).toBeHidden()
  })

  test('without JavaScript a shared city shows every operator', async ({ browser }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    for (const name of ['ZTM GZM', 'PKM Jaworzno']) {
      await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
      await expect(page.getByRole('region', { name: `Bilety i cennik ${name}` })).toBeVisible()
    }
    await page
      .getByRole('list', { name: 'Czyje ceny i instrukcje widzisz' })
      .getByRole('link', { name: 'PKM Jaworzno' })
      .click()
    await expect(page.locator('[data-operator="pkm-jaworzno"] h2').first()).toBeVisible()

    await page.goto('http://localhost:3000/pl/polska/pomorskie/sopot/')
    for (const name of ['ZKM Gdynia', 'ZTM Gdańsk'])
      await expect(
        page.getByRole('region', { name, exact: true }).getByText('Płatność'),
      ).toBeVisible()
    await context.close()
  })

  test('another language keeps the operator of a shared city, and a mangled link does not break the page', async ({
    page,
  }) => {
    await openSharedCity(page, '/pl/polska/slaskie/katowice/#tickets-pkm-jaworzno')
    await page.locator('nav a[lang=en]').click()
    await expect(page).toHaveURL(/\/en\/poland\/silesia\/katowice\/#tickets-pkm-jaworzno$/)
    await expect(
      page.getByRole('region', { name: 'Tickets and prices PKM Jaworzno' }),
    ).toBeInViewport()

    // Another page first: a changed #anchor alone does not load the page again
    await page.goto('http://localhost:3000/pl/')
    await openSharedCity(page, '/pl/polska/slaskie/katowice/#100%')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Katowice')
  })

  test('the browser’s search on the page finds the operator that is not shown', async ({
    page,
  }) => {
    await openSharedCity(page, '/pl/polska/slaskie/katowice/')
    const other = page.locator('[data-operator="pkm-jaworzno"][hidden]').last()
    await expect(other).toHaveAttribute('hidden', 'until-found')
    // What the browser does on a match (its search box is out of reach here)
    await other.dispatchEvent('beforematch')
    await expect(page.getByRole('region', { name: 'Bilety i cennik PKM Jaworzno' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Bilety i cennik ZTM GZM' })).toBeHidden()
  })

  test('a small phone in a shared city shows a whole price first, and each operator’s own phone number and way to pay', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('http://localhost:3000/pl/polska/slaskie/katowice/')
    const gzm = page.locator('#operator-ztm-gzm')
    const pkm = page.locator('#operator-pkm-jaworzno')
    await expect(gzm.getByText(/\d,\d\d\szł/).first()).toBeInViewport({ ratio: 1 })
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
