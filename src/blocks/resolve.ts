import { type Block, isPerOperator, type Template, type TemplateSlot } from './schema'
import type { PageContext } from './types'

// The blocks a slot renders, with "operatorBlocks" replaced by the page operator's own blocks
const resolveBlocks = (blocks: Block[], ctx: PageContext): Block[] =>
  blocks.flatMap((block) =>
    block.type === 'operatorBlocks' ? ('operator' in ctx ? ctx.operator.blocks : []) : [block],
  )

export const resolveSlot = (template: Template, slot: TemplateSlot, ctx: PageContext): Block[] =>
  resolveBlocks(template[slot] ?? [], ctx)

// All operators that share the page of a city, null on every other page, also in a city with a main operator
export const cityOperators = (ctx: PageContext) =>
  ctx.page === 'city' && ctx.sameCity.length ? [ctx.operator, ...ctx.sameCity] : null

type OperatorPart = { operator: string; ctx: PageContext<'city'>; blocks: Block[] }
// Blocks of the page itself (`null`), or the same run of blocks once for every operator of the city
export type SlotPart = { blocks: Block[]; operators: null } | { operators: OperatorPart[] }

// Where several operators share a city's page, consecutive `perOperator` blocks become one part per operator, each with a context
// of its own: `operator` is the one the part is about and `sameCity` the others
export const slotParts = (
  template: Template,
  slot: TemplateSlot,
  ctx: PageContext<'city'>,
): SlotPart[] => {
  const all = [ctx.operator, ...ctx.sameCity]
  const runs: { perOperator: boolean; blocks: Block[] }[] = []
  for (const block of template[slot] ?? []) {
    const perOperator = isPerOperator(block.type)
    const last = runs.at(-1)
    if (last?.perOperator === perOperator) last.blocks.push(block)
    else runs.push({ perOperator, blocks: [block] })
  }
  return runs.map(({ perOperator, blocks }) =>
    perOperator
      ? {
          operators: all.map((operator) => {
            const own = { ...ctx, operator, sameCity: all.filter((other) => other !== operator) }
            return { operator: operator.slug, ctx: own, blocks: resolveBlocks(blocks, own) }
          }),
        }
      : { blocks: resolveBlocks(blocks, ctx), operators: null },
  )
}
