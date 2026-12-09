import 'dotenv/config'
import { INDEXNOW_KEY, INDEXNOW_KEY_FILE, SITE_NOINDEX, SITE_URL } from '@/config/site'
import { buildIndexNowRequests, INDEXNOW_ENDPOINT, sitemapUrls } from '@/seo/indexNow'

// Run AFTER the host has pulled the new files (the service fetches the key file and the pages right away), never
// from the build:  SITE_URL=https://kasownik.eu INDEXNOW_KEY=<key> npm run indexnow [-- --dry-run]
// Needs no build: it reads the LIVE sitemap and refuses to run unless the live key file holds the key, so "files are
// live" is enforced here, not left to a checklist. Every page of the sitemap is submitted.
const dryRun = process.argv.includes('--dry-run')

if (SITE_NOINDEX) {
  console.error('SITE_NOINDEX is set: a staging site must not be submitted.')
  process.exit(1)
}
if (!INDEXNOW_KEY) {
  console.error('Set INDEXNOW_KEY (see docs/seo-launch.md).')
  process.exit(1)
}

const live = async (file: string) => {
  const response = await fetch(`${SITE_URL}/${file}`)
  if (!response.ok) throw new Error(`${SITE_URL}/${file} answers ${response.status}`)
  return response.text()
}

const keyOnHost = (await live(INDEXNOW_KEY_FILE).catch((error: Error) => error.message)).trim()
if (keyOnHost !== INDEXNOW_KEY) {
  const message = `The live ${INDEXNOW_KEY_FILE} does not hold the key (${keyOnHost.slice(0, 60)}): the new deploy is not live yet, or INDEXNOW_KEY differs from the one it was built with.`
  if (!dryRun) {
    console.error(message)
    process.exit(1)
  }
  console.warn(`Warning: ${message}`)
}

const urls = sitemapUrls(await live('sitemap.xml'))
const requests = buildIndexNowRequests({
  siteUrl: SITE_URL,
  key: INDEXNOW_KEY,
  keyFile: INDEXNOW_KEY_FILE,
  urls,
})
console.log(
  `${urls.length} URLs from the live sitemap, ${requests.length} request(s) to ${INDEXNOW_ENDPOINT}`,
)

if (dryRun) {
  console.log(
    JSON.stringify({ ...requests[0], urlList: requests[0]?.urlList.slice(0, 3) }, null, 2),
  )
  process.exit(0)
}

for (const body of requests) {
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  })
  // 200 and 202 are both success (202: key validation pending)
  console.log(`${response.status} ${response.statusText} (${body.urlList.length} URLs)`)
  if (!response.ok) process.exit(1)
}
