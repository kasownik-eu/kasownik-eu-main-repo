import { operatorMarkdownRoute } from '../../../../../_views/markdownRoutes'

// <operator page URL>index.html.md: the Markdown twin of the operator page
const route = operatorMarkdownRoute('pl')
export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = route.generateStaticParams
export const GET = route.GET
