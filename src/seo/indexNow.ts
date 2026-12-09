// IndexNow (https://www.indexnow.org/documentation): tells Bing, Yandex and partners which URLs changed, so they are
// crawled in minutes instead of days. The key is public by design: it is served as /indexnow-key.txt and named in
// `keyLocation`. Pure request building here; the script is src/scripts/indexNow.ts.

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow'
// At most 10 000 URLs per request
export const INDEXNOW_BATCH = 10_000

export const isValidIndexNowKey = (key: string) => /^[A-Za-z0-9-]{8,128}$/.test(key)

export type IndexNowRequest = {
  host: string
  key: string
  keyLocation: string
  urlList: string[]
}

// One request per batch; every URL must be on the host of the site (others are rejected by the service)
export const buildIndexNowRequests = (input: {
  siteUrl: string
  key: string
  keyFile: string
  urls: string[]
}): IndexNowRequest[] => {
  if (!isValidIndexNowKey(input.key))
    throw new Error('INDEXNOW_KEY must be 8-128 characters: a-z A-Z 0-9 -')
  const { host } = new URL(input.siteUrl)
  const urls = [...new Set(input.urls)].filter((url) => new URL(url).host === host)
  const requests: IndexNowRequest[] = []
  for (let i = 0; i < urls.length; i += INDEXNOW_BATCH)
    requests.push({
      host,
      key: input.key,
      keyLocation: `${input.siteUrl.replace(/\/+$/, '')}/${input.keyFile}`,
      urlList: urls.slice(i, i + INDEXNOW_BATCH),
    })
  return requests
}

export const sitemapUrls = (xml: string) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim())
