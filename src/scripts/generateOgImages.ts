import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { getCity, getCityParams, getOperator, getOperatorSlugs } from '@/content'
import { ogFiles, type OgInput } from '@/og/meta'
import { renderOg } from '@/og/render'
import { MAX_FILE_BYTES, OG_DIR, OG_SIZES } from '@/og/spec'
import { routing } from '@/i18n/routing'

// Writes public/og/<locale>/city/<country>/<voivodeship>/<slug>-<hash>-<w>x<h>.png and
// public/og/<locale>/operator/<slug>-<hash>-<w>x<h>.png for every city and operator page.
// The file name holds a hash of what the picture depends on, so an existing file is up to date and is not drawn
// again (the cache in CI is just this folder), and files nobody asks for any more are removed.

const root = path.resolve('public', OG_DIR)

const slogan = async (locale: string): Promise<string> => {
  const messages = JSON.parse(await readFile(path.resolve('messages', `${locale}.json`), 'utf8'))
  const value = messages.Og?.slogan
  if (typeof value !== 'string' || !value)
    throw new Error(`messages/${locale}.json: Og.slogan is missing`)
  return value
}

const jobs: OgInput[] = []
for (const locale of routing.locales) {
  const text = await slogan(locale)
  // The one picture every other page of this language shares
  jobs.push({ locale, type: 'page', slug: 'site', name: '', slogan: text })
  for (const params of getCityParams(locale)) {
    const city = getCity(params, locale)!
    // The city id ("polska/slaskie/katowice"): slugs repeat across voivodeships
    jobs.push({ locale, type: 'city', slug: city.id, name: city.name, slogan: text })
  }
  for (const slug of getOperatorSlugs()) {
    jobs.push({
      locale,
      type: 'operator',
      slug,
      name: getOperator(slug, locale)!.displayName,
      slogan: text,
    })
  }
}

// One literal message for every failure, naming the page; the README of og/ explains what to do about it
const ogFailure = (job: OgInput, size: string, cause: unknown) =>
  new Error(
    `OG image generation failed for ${job.locale}/${job.type}/${job.slug} ("${job.name}", ${size}): ` +
      `${cause instanceof Error ? cause.message : String(cause)}\n` +
      (job.type === 'operator'
        ? '  Fix: shorten displayName in the operator.json of this operator or'
        : job.type === 'city'
          ? '  Fix: this city name does not fit, check its name in cities.json or'
          : '  Fix:') +
      ` the Og.slogan translation in messages/${job.locale}.json. Rules and other causes: og/README.md`,
    { cause },
  )

const wanted = new Set<string>()
let drawn = 0
for (const job of jobs) {
  const files = ogFiles(job)
  for (const size of OG_SIZES) {
    const { file } = files[size]
    wanted.add(file)
    const target = path.join(root, file)
    if (existsSync(target)) continue
    let png: Buffer
    try {
      png = await renderOg(size, job)
    } catch (error) {
      throw ogFailure(job, size, error)
    }
    if (png.length > MAX_FILE_BYTES)
      throw new Error(`${file}: ${png.length} bytes, the limit is ${MAX_FILE_BYTES}`)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, png)
    drawn++
  }
}

let removed = 0
const sweep = async (dir: string) => {
  if (!existsSync(dir)) return
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await sweep(full)
    else if (!wanted.has(path.relative(root, full).split(path.sep).join('/'))) {
      await rm(full)
      removed++
    }
  }
}
await sweep(root)
console.log(
  `Open Graph images: ${wanted.size} files (${drawn} drawn, ${wanted.size - drawn} cached, ${removed} removed)`,
)
