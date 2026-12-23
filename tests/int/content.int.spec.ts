import { cp, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { resolveSlot } from '@/blocks/resolve'
import { pageKinds, type Template } from '@/blocks/schema'
import {
  getCities,
  getCity,
  getCityParams,
  getOperator,
  getOperatorSummaries,
  getSearchData,
  getSearchSource,
  localize,
} from '@/content'
import { jsonSchemas } from '@/content/jsonSchemas'
import { operatorFile } from '@/content/schema'
import { ContentError, loadCatalog } from '@/content/load'

const FIXTURE = path.resolve('tests/fixtures/content')
const city = (slug: string) => ({ country: 'polska', voivodeship: 'slaskie', city: slug })
const cityEn = (slug: string) => ({ country: 'poland', voivodeship: 'silesia', city: slug })

describe('the logo file name', () => {
  // the real operators are the valid shape; only the logo changes
  const withLogo = async (file: string) => {
    const real = JSON.parse(
      await readFile(path.join(FIXTURE, 'polska/slaskie/testowy/operator.json'), 'utf8'),
    )
    return operatorFile.safeParse({ ...real, logo: { file } })
  }

  it("must be logo.<ext>, because the host's statistics count logo requests by that name", async () => {
    expect((await withLogo('logo.svg')).success).toBe(true)
    expect((await withLogo('logo.png')).success).toBe(true)
    const bad = await withLogo('mpk-logo.png')
    expect(bad.success).toBe(false)
    expect(JSON.stringify(bad.error?.issues)).toContain('logo.<ext>')
  })
})

describe('the real data folder', () => {
  it('is valid', () => {
    expect(loadCatalog(path.resolve('data')).operators.size).toBeGreaterThan(0)
  })
})

describe('content views', () => {
  beforeAll(() => {
    process.env.CONTENT_DIR = FIXTURE
  })

  it('falls back to Polish where English is missing', () => {
    expect(localize({ a: { pl: 'Tak', en: 'Yes' }, b: { pl: 'Tylko PL' }, n: 1 }, 'en')).toEqual({
      a: 'Yes',
      b: 'Tylko PL',
      n: 1,
    })
    expect(getCity(cityEn('wspolne'), 'en')?.name).toBe('Wspólne')
  })

  it('resolves an operator for one locale', () => {
    const operator = getOperator('testowy', 'en')!
    expect(operator.logo).toEqual({
      url: '/media/testowy/logo.svg',
      alt: null,
      background: 'light',
    })
    expect(operator.zones).toEqual({
      enabled: true,
      items: [{ name: 'Zone A' }, { name: 'Zone B' }],
      diagram: { type: 'rings' },
    })
    expect(operator.tickets[0]).toMatchObject({ name: 'Bilet jednorazowy', priceNormal: 4 })
    expect(operator.sources?.items?.[0].label).toBe('Website')
    expect(operator.related[0].operator).toMatchObject({ slug: 'inny', name: 'Inny Przewoźnik' })
    expect(operator.cities.map((city) => city.name)).toEqual(['Testville', 'Wspólne'])
    expect(operator.cities[0].region).toBe('Silesian')
  })

  it('builds cities from the operators that list them, primary operator first', () => {
    expect(getCities('pl').map((city) => city.slug)).toEqual(['testowo', 'wspolne'])
    expect(getCity(city('wspolne'), 'pl')?.operators).toEqual(['inny', 'testowy'])
    expect(getCity(city('testowo'), 'pl')?.lines).toEqual({})
    expect(getCity(city('testowo'), 'pl')).toMatchObject({
      id: 'polska/slaskie/testowo',
      params: city('testowo'),
      name: 'Testowo',
      region: 'Śląskie',
      operators: ['testowy'],
    })
    expect(getOperatorSummaries('pl').map((operator) => operator.slug)).toEqual(['inny', 'testowy'])
    expect(getOperator('testowy', 'pl')?.params).toEqual({ country: 'polska', slug: 'testowy' })
  })

  it('translates the country and voivodeship in URLs, not the city or operator', () => {
    expect(getCity(cityEn('testowo'), 'en')).toMatchObject({
      id: 'polska/slaskie/testowo',
      params: cityEn('testowo'),
    })
    expect(getCityParams('en')).toContainEqual(cityEn('testowo'))
    expect(getOperator('testowy', 'en', 'poland')?.params).toEqual({
      country: 'poland',
      slug: 'testowy',
    })
    // The segments of one language do not work in another
    expect(getCity(city('testowo'), 'en')).toBeNull()
    expect(getCity(cityEn('testowo'), 'pl')).toBeNull()
    expect(getOperator('testowy', 'en', 'polska')).toBeNull()
  })

  it('builds the site search data for every city and operator, versioned by content', () => {
    const data = getSearchData('en')
    expect(data.docs.filter((doc) => doc.kind === 'city').map((doc) => doc.name)).toEqual(
      getCities('en').map((city) => city.name),
    )
    expect(data.docs.filter((doc) => doc.kind === 'operator')).toHaveLength(
      getOperatorSummaries('en').length,
    )
    expect(data.docs.find((doc) => doc.id === 'city:polska/slaskie/testowo')).toEqual({
      id: 'city:polska/slaskie/testowo',
      kind: 'city',
      slug: 'testowo',
      params: cityEn('testowo'),
      name: 'Testville',
      country: 'Poland',
      region: 'Silesian',
      keywords: '',
    })
    // Operators are found by the cities they serve
    expect(data.docs.find((doc) => doc.id === 'operator:testowy')?.keywords).toContain('Testville')
    // The city most operators serve comes first among the popular ones
    expect(data.popular[0]).toBe('city:polska/slaskie/wspolne')
    expect(data.version).toMatch(/^[0-9a-f]{16}$/)
    expect(getSearchData('en').version).toBe(data.version)
    expect(getSearchData('pl').version).not.toBe(data.version)
    expect(getSearchSource('en')).toEqual({
      locale: 'en',
      version: data.version,
      url: `/search/en.json?v=${data.version}`,
    })
  })

  it('returns null for unknown slugs', () => {
    expect(getOperator('nope', 'pl')).toBeNull()
    expect(getCity(city('nope'), 'pl')).toBeNull()
    expect(getCity({ ...city('wspolne'), voivodeship: 'mazowieckie' }, 'pl')).toBeNull()
    // An operator page exists only under its own country
    expect(getOperator('testowy', 'pl', 'czechy')).toBeNull()
  })
})

describe('content validation', () => {
  let dir: string
  const operatorDir = () => path.join(dir, 'polska', 'slaskie', 'testowy')
  const write = (file: string, data: unknown) =>
    writeFile(path.join(operatorDir(), file), JSON.stringify(data))
  const problems = () => {
    try {
      loadCatalog(dir)
    } catch (err) {
      if (err instanceof ContentError) return err.problems
      throw err
    }
    return []
  }

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'content-'))
    await cp(FIXTURE, dir, { recursive: true })
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  it('accepts the fixture', () => {
    expect(problems()).toEqual([])
  })

  it('lists every problem at once, with file and field', async () => {
    await write('tickets.json', {
      tickets: [{ category: 'lifetime', name: { pl: 'X' }, colour: 'red' }],
    })
    await unlink(path.join(operatorDir(), 'images', 'logo.svg'))
    await writeFile(path.join(operatorDir(), 'ticket.json'), '{}')

    const found = problems()
    expect(found).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/testowy\/tickets\.json at tickets\.0\.category:/),
        expect.stringMatching(/testowy\/tickets\.json at tickets\.0: Unrecognized key: "colour"/),
        expect.stringMatching(/testowy\/images\/logo\.svg: image is missing/),
        expect.stringMatching(/testowy\/ticket\.json: unknown file/),
      ]),
    )
  })

  it('rejects broken JSON and a missing operator.json', async () => {
    await writeFile(path.join(operatorDir(), 'zones.json'), '{ "enabled": tru')
    await unlink(path.join(dir, 'polska', 'slaskie', 'inny', 'operator.json'))
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/testowy\/zones\.json: not valid JSON/),
        expect.stringMatching(/inny\/operator\.json: file is missing/),
      ]),
    )
  })

  it('checks references between files', async () => {
    await write('operator.json', {
      name: 'Testowy',
      displayName: { pl: 'Testowy' },
      related: [
        { operator: 'ghost', relation: 'regional', ticketValidity: 'invalid' },
        {
          operator: 'testowy',
          relation: 'sharedArea',
          ticketValidity: 'invalid',
          cities: [{ city: 'nowhere', ticketValidity: 'valid' }],
        },
      ],
    })
    await write('cities.json', [
      { slug: 'wspolne', name: { pl: 'Inna nazwa' }, primary: true },
      { slug: 'gdzies', name: { pl: 'Gdzieś' }, voivodeship: 'mazowieckie' },
    ])

    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/related operator "ghost" does not exist/),
        expect.stringMatching(/ticket rule for "nowhere" needs a city that both/),
        expect.stringMatching(/city "wspolne" \(slaskie\) has a different name/),
        expect.stringMatching(
          /city "polska\/slaskie\/wspolne" is marked primary by several operators/,
        ),
        expect.stringMatching(/city "gdzies" points to unknown voivodeship "mazowieckie"/),
      ]),
    )
  })

  it('requires every ticket form to be described once in tickets.json media', async () => {
    const action = { pl: 'Skasuj w kasowniku' }
    await write('tickets.json', {
      tickets: [{ category: 'single', name: { pl: 'X' }, media: ['paper', 'app', 'paper'] }],
      media: [
        { type: 'paper', action },
        { type: 'paper', action },
      ],
    })
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/tickets\.json: media "paper" is described twice/),
        expect.stringMatching(/tickets\.json at tickets\.0: media "app" is not described/),
        expect.stringMatching(/tickets\.json at tickets\.0: a media type is listed twice/),
      ]),
    )
  })

  it('numbers namesakes in one voivodeship with _2, _3… and nothing else', async () => {
    const nowaWies = { pl: 'Nowa Wieś' }
    await write('cities.json', [
      { slug: 'nowa-wies', name: nowaWies },
      { slug: 'nowa-wies_2', name: nowaWies },
    ])
    expect(problems()).toEqual([])
    expect(loadCatalog(dir).cities.has('polska/slaskie/nowa-wies_2')).toBe(true)

    await write('cities.json', [
      { slug: 'nowa-wies', name: nowaWies },
      { slug: 'nowa-wies-gorna', name: nowaWies },
      { slug: 'testowo_2', name: { pl: 'Testowo' } },
    ])
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /slaskie: city "Nowa Wieś" has slugs "nowa-wies", "nowa-wies-gorna"; namesakes use one slug/,
        ),
        expect.stringMatching(/slaskie: city "Testowo" has slug "testowo_2", but _N is only for/),
      ]),
    )
  })

  it('numbers from 2 up', async () => {
    await write('cities.json', [{ slug: 'zle_1', name: { pl: 'Złe' } }])
    expect(problems()).toEqual([expect.stringMatching(/testowy\/cities\.json at 0\.slug: /)])
  })

  it('treats the same slug in two voivodeships as two cities', async () => {
    await mkdir(path.join(dir, 'polska', 'opolskie'))
    await writeFile(
      path.join(dir, 'polska', 'opolskie', 'voivodeship.json'),
      JSON.stringify({ code: 'PL-16', name: { pl: 'Opolskie' } }),
    )
    await write('cities.json', [
      { slug: 'wspolne', name: { pl: 'Wspólne' } },
      { slug: 'wspolne', name: { pl: 'Wspólne Opolskie' }, voivodeship: 'opolskie' },
    ])
    expect(problems()).toEqual([])
    const { cities } = loadCatalog(dir)
    expect(cities.get('polska/opolskie/wspolne')?.operators).toEqual(['testowy'])
    expect(cities.get('polska/slaskie/wspolne')?.operators).toEqual(['inny', 'testowy'])
  })

  it('rejects folders named like the fixed parts of the URLs', async () => {
    await cp(path.join(dir, 'polska', 'slaskie'), path.join(dir, 'polska', 'operator'), {
      recursive: true,
    })
    await cp(path.join(dir, 'polska', 'country.json'), path.join(dir, 'miasta', 'country.json'))
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/polska\/operator: "operator" is a fixed part of the site's URLs/),
        expect.stringMatching(/^miasta: "miasta" is a fixed part of the site's URLs/),
      ]),
    )
  })

  it('keeps translated URL segments unique and clear of the fixed ones', async () => {
    const voivodeship = (folder: string, en: string) =>
      writeFile(
        path.join(dir, 'polska', folder, 'voivodeship.json'),
        JSON.stringify({ code: 'PL-16', name: { pl: folder }, slugs: { en } }),
      )
    await mkdir(path.join(dir, 'polska', 'opolskie'))
    await mkdir(path.join(dir, 'polska', 'lubuskie'))
    await voivodeship('opolskie', 'silesia')
    await voivodeship('lubuskie', 'operator')
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/has the "en" slug "silesia", already used by/),
        expect.stringMatching(/has the "en" slug "operator", which is a fixed part/),
      ]),
    )
  })

  it('requires URL-safe folder names', async () => {
    await cp(operatorDir(), path.join(dir, 'polska', 'slaskie', 'Zły Folder'), { recursive: true })
    expect(problems()).toEqual([expect.stringMatching(/Zły Folder: folder names are URL slugs/)])
  })
})

describe('JSON schemas for editors', () => {
  it('are up to date (run `npm run generate:schemas`)', async () => {
    for (const [name, schema] of Object.entries(jsonSchemas())) {
      const file = path.resolve('schemas', `${name}.schema.json`)
      expect(JSON.parse(await readFile(file, 'utf8')), file).toEqual(schema)
    }
  })
})

describe('templates', () => {
  let templates: string
  const TEMPLATES = path.resolve('templates')
  const write = (file: string, data: unknown) =>
    writeFile(path.join(templates, file), JSON.stringify(data))
  const problems = (content = FIXTURE) => {
    try {
      loadCatalog(content, templates)
    } catch (err) {
      if (err instanceof ContentError) return err.problems
      throw err
    }
    return []
  }

  beforeEach(async () => {
    templates = await mkdtemp(path.join(tmpdir(), 'templates-'))
    await cp(TEMPLATES, templates, { recursive: true })
  })
  afterEach(() => rm(templates, { recursive: true, force: true }))

  it('loads a default template for every page', () => {
    const catalog = loadCatalog(FIXTURE, templates)
    for (const page of pageKinds) expect(catalog.templates[page].has('default')).toBe(true)
  })

  it('rejects unknown blocks, misspelled settings and blocks from another page', async () => {
    await write('city/broken.json', {
      main: [
        { type: 'carousel' },
        { type: 'relatedOperators', visibel: 3 },
        { type: 'citiesBrowser' },
      ],
    })
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/templates\/city\/broken\.json at main\.0\.type: /),
        expect.stringMatching(
          /templates\/city\/broken\.json at main\.1: Unrecognized key: "visibel"/,
        ),
      ]),
    )

    await write('city/broken.json', { main: [{ type: 'citiesBrowser' }] })
    expect(problems()).toEqual([
      'templates/city/broken.json at main.0: block "citiesBrowser" cannot be used on city pages',
    ])
  })

  it('requires a default per page and known page folders', async () => {
    await unlink(path.join(templates, 'operators', 'default.json'))
    await cp(path.join(templates, 'city'), path.join(templates, 'town'), { recursive: true })
    expect(problems()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/templates\/operators\/default\.json: file is missing/),
        expect.stringMatching(/templates\/town: unknown page/),
      ]),
    )
  })

  it("checks the operator's template names and own blocks", async () => {
    const content = await mkdtemp(path.join(tmpdir(), 'content-'))
    try {
      await cp(FIXTURE, content, { recursive: true })
      const file = path.join(content, 'polska', 'slaskie', 'testowy', 'operator.json')
      const info = JSON.parse(await readFile(file, 'utf8'))
      await writeFile(
        file,
        JSON.stringify({ ...info, templates: { city: 'ghost' }, blocks: [{ type: 'tickets' }] }),
      )
      expect(problems(content)).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/testowy\/operator\.json at blocks\.0\.type: /),
        ]),
      )

      await writeFile(file, JSON.stringify({ ...info, templates: { city: 'ghost' } }))
      expect(problems(content)).toEqual([
        expect.stringMatching(
          /testowy\/operator\.json: template "ghost" does not exist in templates\/city\//,
        ),
      ])
    } finally {
      await rm(content, { recursive: true, force: true })
    }
  })

  it("puts the operator's own blocks where the template says", () => {
    process.env.CONTENT_DIR = FIXTURE
    const operator = getOperator('testowy', 'pl')!
    expect(operator.templates).toEqual({ city: 'default', operator: 'default' })
    const template = {
      main: [{ type: 'operatorHeader' }, { type: 'operatorBlocks' }, { type: 'tickets' }],
    } as Template

    const blocks = resolveSlot(template, 'main', { page: 'operator', locale: 'pl', operator })
    expect(blocks.map((block) => block.type)).toEqual(['operatorHeader', 'notice', 'tickets'])
    expect(localize(blocks[1], 'en')).toEqual({
      type: 'notice',
      tone: 'warning',
      title: 'Disruption',
      text: 'Objazd linii 1.',
    })
    // List pages have no operator: the placeholder renders nothing
    expect(
      resolveSlot(template, 'main', { page: 'cities', locale: 'pl', cities: [] }),
    ).toHaveLength(2)
  })
})
