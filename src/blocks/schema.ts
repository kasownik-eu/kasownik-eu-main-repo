import { z } from 'zod'

import { localizedText, optionalText, slug } from '@/content/primitives'

// Block and template definitions without React, so the content loader and CLI scripts can validate templates.
// A template (templates/<page>/<name>.json) lists blocks per slot; src/blocks/registry.tsx renders each type.

export const pageKinds = ['home', 'city', 'operator', 'cities', 'operators'] as const
export type PageKind = (typeof pageKinds)[number]

// Slots of the page shell (src/blocks/RenderTemplate.tsx): above <main>; full width at the start of <main>;
// the content column of <main>; full width below it
export const templateSlots = ['top', 'hero', 'main', 'bottom'] as const
export type TemplateSlot = (typeof templateSlots)[number]

const OPERATOR_PAGES = ['city', 'operator'] as const
const LIST_PAGES = ['cities', 'operators'] as const
// Pages that sit somewhere in the city/operator tree; the home page is its root and has no breadcrumbs
const TREE_PAGES = [...OPERATOR_PAGES, ...LIST_PAGES] as const
const ALL_PAGES = pageKinds

type BlockDefinition = {
  pages: readonly PageKind[]
  // Settings written next to "type" in the template, e.g. { "type": "relatedOperators", "visible": 3 }
  settings: z.ZodObject
  // Also allowed in an operator's own `blocks` (operator.json), placed by the template's "operatorBlocks"
  operatorContent?: boolean
  // Content of one operator: in a city several operators run in it is rendered for each of them, and the reader sees the
  // chosen one's (RenderTemplate). The other blocks are the page's own and appear once
  perOperator?: boolean
}

// Sections of an operator's content that the jump navigation can point to (the value is the section's #anchor), and the
// block that renders each
export const sectionBlocks = {
  purchase: 'purchaseMethods',
  help: 'purchaseMethods',
  tickets: 'tickets',
  zones: 'zones',
  cities: 'servedCities',
  related: 'relatedOperators',
} as const
export type SectionId = keyof typeof sectionBlocks
const sectionIds = Object.keys(sectionBlocks) as [SectionId, ...SectionId[]]

const none = () => z.strictObject({})
const define = <P extends readonly PageKind[], S extends z.ZodObject>(
  pages: P,
  settings: S,
  options: Pick<BlockDefinition, 'operatorContent' | 'perOperator'> = {},
) => ({ pages, settings, ...options }) satisfies BlockDefinition

export const blockDefinitions = {
  // Shared: "Cities › Poland › region › city" on detail pages, "Cities › Poland" on lists
  breadcrumbs: define(TREE_PAGES, none()),

  // City and operator pages
  sampleNotice: define(OPERATOR_PAGES, none()),
  operatorHeader: define(OPERATOR_PAGES, none()),
  // Bar with links to the page's sections that stays at the top while the page scrolls. A section with nothing to show
  // is left out on that page; the order should be the page's own
  sectionNav: define(
    OPERATOR_PAGES,
    z.strictObject({ sections: z.array(z.enum(sectionIds)).min(2) }),
  ),
  purchaseMethods: define(OPERATOR_PAGES, none(), { perOperator: true }),
  tickets: define(OPERATOR_PAGES, none(), { perOperator: true }),
  zones: define(OPERATOR_PAGES, none(), { perOperator: true }),
  servedCities: define(OPERATOR_PAGES, none(), { perOperator: true }),
  relatedOperators: define(
    OPERATOR_PAGES,
    z.strictObject({
      // Cards shown before "Show all"
      visible: z.int().min(1).max(12).optional(),
    }),
    { perOperator: true },
  ),
  sourceFooter: define(OPERATOR_PAGES, none()),
  // Placeholder: the operator's own `blocks` from operator.json are rendered here
  operatorBlocks: define(OPERATOR_PAGES, none(), { perOperator: true }),

  // List pages
  pageHeading: define(
    LIST_PAGES,
    z.strictObject({
      countrySelect: z.boolean().optional(),
    }),
  ),
  citiesBrowser: define(['cities'] as const, none()),
  operatorsBrowser: define(['operators'] as const, none()),
  listFooter: define(LIST_PAGES, none()),

  // Home page: the yellow hero with the search (a full-width band: put it in "hero"), the tour of an operator page
  homeHero: define(['home'] as const, none()),
  operatorTour: define(['home'] as const, none()),

  // Shared parts, usable on any page
  // "Where our information comes from": AI drafts, a person checks, readers report errors
  aiSources: define(ALL_PAGES, none()),
  // Black footer with the tram strip, a page-specific note and "Report an error"
  siteFooter: define(
    ALL_PAGES,
    z.strictObject({
      note: localizedText,
    }),
  ),

  // Generic content parts, usable anywhere and in an operator's own blocks
  notice: define(
    ALL_PAGES,
    z.strictObject({
      tone: z.enum(['info', 'warning']).optional(),
      title: optionalText,
      text: localizedText,
    }),
    { operatorContent: true },
  ),
  text: define(
    ALL_PAGES,
    z.strictObject({
      // Section anchor (#id); defaults to the block's position
      id: slug.optional(),
      title: localizedText,
      lead: optionalText,
      // Paragraphs are separated by a blank line
      body: localizedText,
    }),
    { operatorContent: true },
  ),
} as const

export type BlockType = keyof typeof blockDefinitions
export type BlockPages<T extends BlockType> = (typeof blockDefinitions)[T]['pages'][number]
export type BlockOf<T extends BlockType> = { type: T } & z.infer<
  (typeof blockDefinitions)[T]['settings']
>
export type Block = { [T in BlockType]: BlockOf<T> }[BlockType]

export const blockTypes = Object.keys(blockDefinitions) as BlockType[]

const blockSchemaOf = (types: BlockType[]) =>
  z.discriminatedUnion(
    'type',
    types.map((type) =>
      blockDefinitions[type].settings.extend({ type: z.literal(type) }),
    ) as unknown as [z.ZodObject, ...z.ZodObject[]],
  ) as unknown as z.ZodType<Block>

export const blockSchema = blockSchemaOf(blockTypes)

export const operatorBlockTypes = blockTypes.filter(
  (type) => (blockDefinitions[type] as BlockDefinition).operatorContent,
)
export const operatorBlockSchema = blockSchemaOf(operatorBlockTypes)

export const templateFile = z
  .strictObject({
    // What the template is for; not rendered
    description: z.string().optional(),
    top: z.array(blockSchema).optional(),
    hero: z.array(blockSchema).optional(),
    main: z.array(blockSchema).optional(),
    bottom: z.array(blockSchema).optional(),
  })
  .superRefine((template, ctx) => {
    // The jump navigation may only list sections some block of the template renders
    const used = new Set<string>(
      templateSlots.flatMap((slot) => (template[slot] ?? []).map((block) => block.type)),
    )
    for (const slot of templateSlots)
      template[slot]?.forEach((block, index) => {
        if (block.type !== 'sectionNav') return
        block.sections.forEach((id, position) => {
          if (used.has(sectionBlocks[id])) return
          ctx.addIssue({
            code: 'custom',
            path: [slot, index, 'sections', position],
            message: `"${id}" needs the block "${sectionBlocks[id]}", which this template does not have`,
          })
        })
      })
  })
export type Template = z.infer<typeof templateFile>

export const isPerOperator = (type: BlockType) =>
  Boolean((blockDefinitions[type] as BlockDefinition).perOperator)

export const allowsPage = (type: BlockType, page: PageKind) =>
  (blockDefinitions[type].pages as readonly PageKind[]).includes(page)
