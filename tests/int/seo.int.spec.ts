import { describe, expect, it } from 'vitest'

import {
  breadcrumbJsonLd,
  contentPageJsonLd,
  homeJsonLd,
  ORGANIZATION_ID,
  serializeJsonLd,
  WEBSITE_ID,
} from '@/seo/jsonLd'
import {
  buildIndexNowRequests,
  INDEXNOW_BATCH,
  isValidIndexNowKey,
  sitemapUrls,
} from '@/seo/indexNow'

describe('JSON-LD', () => {
  it('escapes < so a text cannot close the script tag', () => {
    const text = serializeJsonLd({ name: '</script><b>' })
    expect(text).not.toContain('<')
    expect(JSON.parse(text).name).toBe('</script><b>')
  })

  it('numbers breadcrumbs from 1 and keeps their absolute URLs', () => {
    const list = breadcrumbJsonLd([
      { name: 'Cities', url: 'https://x.eu/pl/miasta/' },
      { name: 'Katowice', url: 'https://x.eu/pl/polska/slaskie/katowice/' },
    ])
    expect(list.itemListElement).toMatchObject([
      { position: 1, item: 'https://x.eu/pl/miasta/' },
      { position: 2, name: 'Katowice' },
    ])
  })

  it('describes a content page without inventing fields', () => {
    const data = contentPageJsonLd({
      locale: 'pl',
      url: 'https://x.eu/pl/a/',
      name: 'A',
      about: { type: 'City', name: 'A' },
      breadcrumbs: [{ name: 'A', url: 'https://x.eu/pl/a/' }],
    })
    const page = (data['@graph'] as Record<string, unknown>[]).find(
      (n) => n['@type'] === 'WebPage',
    )!
    expect(page.isBasedOn).toBeUndefined()
    expect(page.dateModified).toBeUndefined()
    expect(page.isPartOf).toEqual({ '@id': WEBSITE_ID })
  })

  it('links the home WebSite to its publisher', () => {
    const graph = homeJsonLd({ locale: 'en', description: 'd' })['@graph'] as Record<
      string,
      unknown
    >[]
    expect(graph.find((n) => n['@type'] === 'WebSite')?.publisher).toEqual({
      '@id': ORGANIZATION_ID,
    })
  })
})

describe('IndexNow', () => {
  const base = { siteUrl: 'https://x.eu/', key: 'abcdef123456', keyFile: 'indexnow-key.txt' }

  it('validates the key format', () => {
    expect(isValidIndexNowKey('abcdef123456')).toBe(true)
    expect(isValidIndexNowKey('short')).toBe(false)
    expect(isValidIndexNowKey('has space in it!')).toBe(false)
  })

  it('builds one request with the key location, de-duplicated and on this host only', () => {
    const [request, ...rest] = buildIndexNowRequests({
      ...base,
      urls: ['https://x.eu/pl/', 'https://x.eu/pl/', 'https://other.eu/pl/'],
    })
    expect(rest).toHaveLength(0)
    expect(request).toEqual({
      host: 'x.eu',
      key: 'abcdef123456',
      keyLocation: 'https://x.eu/indexnow-key.txt',
      urlList: ['https://x.eu/pl/'],
    })
  })

  it('splits more than 10 000 URLs into batches', () => {
    const urls = Array.from({ length: INDEXNOW_BATCH + 1 }, (_, i) => `https://x.eu/p${i}/`)
    expect(buildIndexNowRequests({ ...base, urls }).map((r) => r.urlList.length)).toEqual([
      INDEXNOW_BATCH,
      1,
    ])
  })

  it('rejects a bad key and reads URLs from a sitemap', () => {
    expect(() => buildIndexNowRequests({ ...base, key: 'x', urls: [] })).toThrow()
    expect(
      sitemapUrls(
        '<urlset><url><loc>https://x.eu/a/</loc></url><url><loc> https://x.eu/b/ </loc></url></urlset>',
      ),
    ).toEqual(['https://x.eu/a/', 'https://x.eu/b/'])
  })
})
