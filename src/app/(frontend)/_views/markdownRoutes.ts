import type { CityParams, OperatorParams } from '@/i18n/hrefs'
import { getCityParams, getOperatorParams } from '@/content'
import type { Locale } from '@/i18n/routing'
import { cityMarkdownFor, fullMarkdownFor, operatorMarkdownFor } from '@/llm/site'

// Markdown twins of the pages (<page URL>index.html.md) and the full text per language. Route handlers answer at build
// time only (`output: 'export'`): each route file re-exports `dynamic`, `dynamicParams` and `generateStaticParams`.

const markdown = (body: string | null) =>
  body === null
    ? new Response('Not found', { status: 404 })
    : new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })

export const cityMarkdownRoute = (locale: Locale) => ({
  generateStaticParams: () => getCityParams(locale),
  GET: async (_request: Request, { params }: { params: Promise<CityParams> }) =>
    markdown(cityMarkdownFor(await params, locale)),
})

export const operatorMarkdownRoute = (locale: Locale) => ({
  generateStaticParams: () => getOperatorParams(locale),
  GET: async (_request: Request, { params }: { params: Promise<OperatorParams> }) =>
    markdown(operatorMarkdownFor(await params, locale)),
})

export const fullTextRoute = (locale: Locale) => ({
  GET: async () => markdown(fullMarkdownFor(locale)),
})
