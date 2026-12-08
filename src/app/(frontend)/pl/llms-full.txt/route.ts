import { fullTextRoute } from '../../_views/markdownRoutes'

// /pl/llms-full.txt: everything the site says in this language, in one Markdown file
export const dynamic = 'force-static'
export const GET = fullTextRoute('pl').GET
