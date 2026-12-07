import { z } from 'zod'

// Building blocks shared by the content schemas (src/content/schema.ts) and the block schemas (src/blocks/schema.ts)

export const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, digits and hyphens')

// A city's URL segment: a slug, plus `_2`, `_3`… for a namesake in the same voivodeship (two "Nowa Wieś")
export const CITY_SLUG = /^([a-z0-9]+(?:-[a-z0-9]+)*)(?:_([2-9]|[1-9]\d+))?$/
export const citySlug = z
  .string()
  .regex(
    CITY_SLUG,
    'Use lowercase letters, digits and hyphens; a namesake in the same voivodeship ends with _2, _3…',
  )

// Polish is required; English falls back to Polish when missing
export const localizedText = z.strictObject({
  pl: z.string().min(1),
  en: z.string().min(1).optional(),
})

export const optionalText = localizedText.nullish()

// Text of the shared dictionary: every language is required (Claude translates the Polish original, see `context`).
// A new language = a new key here and in `locales`
export const dictionaryText = z.strictObject({
  pl: z.string().min(1),
  en: z.string().min(1),
})
