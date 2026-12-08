import { cityMarkdownRoute } from '../../../../../_views/markdownRoutes'

// <city page URL>index.html.md: the Markdown twin of the city page
const route = cityMarkdownRoute('pl')
export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = route.generateStaticParams
export const GET = route.GET
