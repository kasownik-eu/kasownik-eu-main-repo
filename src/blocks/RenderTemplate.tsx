import React from 'react'

import { OperatorChoice, OperatorPanel } from '@/components/city/OperatorChoice'
import { localize } from '@/content'

import { blockRegistry } from './registry'
import { cityOperators, resolveSlot, slotParts } from './resolve'
import type { Block, Template, TemplateSlot } from './schema'
import type { BlockComponent, PageContext } from './types'

type Props = {
  template: Template
  ctx: PageContext
}

const renderBlocks = (blocks: Block[], ctx: PageContext, prefix: string) =>
  blocks.map((block, index) => {
    // The loader only lets a template use blocks allowed on its page kind, so ctx matches the block's pages
    const Component = blockRegistry[block.type as keyof typeof blockRegistry] as BlockComponent<
      typeof block.type
    >
    const id = `${prefix}-${index}`
    return (
      <Component key={id} id={id} ctx={ctx as never} block={localize(block, ctx.locale) as never} />
    )
  })

function Slot({ template, ctx, slot }: Props & { slot: TemplateSlot }) {
  if (ctx.page !== 'city' || !cityOperators(ctx))
    return renderBlocks(resolveSlot(template, slot, ctx), ctx, slot)

  return slotParts(template, slot, ctx).map((part, index) => {
    const id = `${slot}-${index}`
    return (
      <React.Fragment key={id}>
        {part.operators
          ? part.operators.map(({ operator, ctx: own, blocks }) => (
              <OperatorPanel key={operator} operator={operator}>
                {renderBlocks(blocks, own, id)}
              </OperatorPanel>
            ))
          : renderBlocks(part.blocks, ctx, id)}
      </React.Fragment>
    )
  })
}

// Without JavaScript nothing can switch the operator, so all of them are shown, one after another under their names. In
// the first cascade layer, where !important wins over the one that hides `[hidden]` (Tailwind's base layer)
const SHOW_EVERY_OPERATOR =
  '@layer theme{div[data-operator]{display:block!important}[data-answers]{display:flex!important}}'

// Page shell shared by every page: top (breadcrumbs) in the content column, then <main> with the full-width
// hero bands and the content column, and bottom full width
export function RenderTemplate({ template, ctx }: Props) {
  const operators = cityOperators(ctx)
  const page = (
    <>
      {template.top?.length ? (
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <Slot template={template} ctx={ctx} slot="top" />
        </div>
      ) : null}
      <main id="main" tabIndex={-1} className="outline-none">
        <Slot template={template} ctx={ctx} slot="hero" />
        <div className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6">
          <Slot template={template} ctx={ctx} slot="main" />
        </div>
      </main>
      <Slot template={template} ctx={ctx} slot="bottom" />
    </>
  )
  return operators ? (
    <OperatorChoice
      operators={operators.map(({ slug }) => slug)}
      main={ctx.page === 'city' && ctx.city.primary !== null}
    >
      {page}
      <noscript>
        <style>{SHOW_EVERY_OPERATOR}</style>
      </noscript>
    </OperatorChoice>
  ) : (
    page
  )
}
