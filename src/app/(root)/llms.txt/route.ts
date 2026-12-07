import { llmsTxtContent } from '@/llm/site'

// /llms.txt (https://llmstxt.org): the index of the site for language models, links to the Markdown twins of the pages
export const dynamic = 'force-static'

export const GET = () =>
  new Response(llmsTxtContent(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
