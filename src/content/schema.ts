import { z } from 'zod'

import {
  channelKinds,
  dictionaryParams,
  accessKinds,
  evidenceFiles,
  operatorRelations,
  stepKinds,
  purchaseMethodTypes,
  validationKinds,
  ticketCategories,
  ticketMediaTypes,
  ticketTypes,
  logoBackgrounds,
  luggageTypes,
  ticketValidities,
  transportModes,
} from './enums'
import { operatorBlockSchema } from '@/blocks/schema'

import { dictionaryText, localizedText, optionalText, slug } from './primitives'

export { localizedText } from './primitives'

// Schemas of the files under data/<country>/<voivodeship>/<operator>/. Objects are strict so a typo in a key
// fails the build instead of silently hiding a field. Optional fields accept null.

const url = z.url().nullish()
const price = z.number().nonnegative().nullish()
const modes = z.array(z.enum(transportModes)).nullish()
// Pages the operator-research skill used and the checker re-reads: the whole <main>/<body> text, or only the XPath block
const sourcePages = z.array(z.strictObject({ url: z.url(), xpath: z.string().nullish() })).nullish()

// A file in the operator's images/ folder
export const image = z.strictObject({
  file: z.string().regex(/^[\w.-]+$/, 'A plain file name inside images/'),
  alt: optionalText,
})

export const countryFile = z.strictObject({
  code: z.string().regex(/^[A-Z]{2}$/, 'ISO 3166-1 alpha-2, e.g. "PL"'),
  name: localizedText,
})

export const voivodeshipFile = z.strictObject({
  code: z.string().regex(/^[A-Z]{2}-\w+$/, 'ISO 3166-2, e.g. "PL-24"'),
  name: localizedText,
})

export const operatorFile = z.strictObject({
  name: z.string().min(1),
  // Short name with the city ("MZK Bielsko-Biała"): shown on the Open Graph image, so it must fit in two lines of it
  displayName: localizedText,
  shortName: z.string().nullish(),
  // Shows a notice that names, prices and rules are made up
  sampleData: z.boolean().optional(),
  label: optionalText,
  // `background` is set by `npm run prebuild` (copyImages) from the logo's contrast with white
  logo: image.extend({ background: z.enum(logoBackgrounds).optional() }).nullish(),
  description: optionalText,
  // Text of the page's <meta name="description"> / og:description. Optional: without it the page uses a standard
  // sentence built from the name and cities (messages `Metadata.operatorDescription*`)
  pageDescription: z
    .strictObject({
      pl: z.string().min(100).max(200),
      en: z.string().min(100).max(200).optional(),
    })
    .nullish(),
  websiteUrl: url,
  timetableUrl: url,
  transportModes: modes,
  zoneCount: z.number().int().nonnegative().nullish(),
  currency: z.string().nullish(),
  paymentInfo: optionalText,
  hotline: z.string().nullish(),
  servicePoint: optionalText,
  verifiedAt: z.iso.date().nullish(),
  // Other carriers in the area, shown on every page of this operator
  related: z
    .array(
      z.strictObject({
        operator: slug,
        relation: z.enum(operatorRelations),
        ticketValidity: z.enum(ticketValidities),
        note: optionalText,
        coverage: optionalText,
      }),
    )
    .nullish(),
  sources: z
    .strictObject({
      items: z.array(z.strictObject({ label: localizedText, url })).nullish(),
      aiAssisted: z.boolean().optional(),
    })
    .nullish(),
  // Pages with the price list, zones and rules note (tickets.json, zones.json)
  tariffSources: sourcePages,
  // Pages with the rules for luggage, bikes, pets and strollers (tickets.json `luggage`)
  luggageSources: sourcePages,
  // Pages on how to buy tickets and start a ride with them (purchase.json): buying and validating is one flow
  purchaseSources: sourcePages,
  // Pages describing the fare zones (list, map), for zones.json
  zoneSources: sourcePages,
  // Page templates (templates/<page>/<name>.json) for this operator's city and operator pages; default "default"
  templates: z.strictObject({ city: slug.optional(), operator: slug.optional() }).nullish(),
  // The operator's own content parts (notice, text), rendered where the template puts "operatorBlocks"
  blocks: z.array(operatorBlockSchema).nullish(),
})

// The cities this operator serves. A city may be listed by several operators; `primary` picks whose content
// fills the city page (default: the first operator by name)
export const citiesFile = z.array(
  z.strictObject({
    slug,
    name: localizedText,
    // Defaults to the operator's voivodeship (folder); set it for carriers crossing voivodeship borders
    voivodeship: slug.optional(),
    primary: z.boolean().optional(),
  }),
)

export const purchaseFile = z
  .array(
    z
      .strictObject({
        type: z.enum(purchaseMethodTypes),
        // Overrides the label of the type (messages "PurchaseMethods.type")
        title: optionalText,
        subtitle: optionalText,
        validation: z.array(z.enum(validationKinds)).max(3).nullish(),
        // The way to buy: keys of the shared dictionary (data/dictionary/channels.json). The steps come from there;
        // one method may use several keys (e.g. a machine at the stop and a machine on board). Not together with `steps`
        channels: z.array(slug).min(1).max(4).nullish(),
        // Operator values the chosen channels fill into their texts (`<placeholders>`)
        params: z
          .strictObject({
            // Which ways in the operator offers for `app-operator-*`: the app, a website, or both
            access: z.enum(accessKinds).optional(),
            webShopUrl: url,
            // In the genitive after "do", e.g. "Punktu Obsługi Pasażera"
            servicePoint: optionalText,
            infoUrl: url,
            // In the accusative, e.g. "Metrokartę"
            cityCard: optionalText,
            // Appended to the payment step of `driver-*` channels
            commission: optionalText,
          })
          .nullish(),
        // Own ordered flow, for a way to buy the dictionary has no channel for (deprecated: use `channels`)
        steps: z
          .array(z.strictObject({ kind: z.enum(stepKinds), text: localizedText }))
          .max(10)
          .nullish(),
        noValidationText: optionalText,
        photos: z
          .array(z.strictObject({ image, caption: localizedText, alt: optionalText }))
          .max(6)
          .nullish(),
      })
      .refine((method) => !(method.channels?.length && method.steps?.length), {
        message: 'Use either channels (dictionary keys) or steps, not both',
      }),
  )
  .max(8)

// What the operator-research skill found out and where: every fact it is sure about, with a verbatim quote from an
// official page. The checker (`npm run check:operators`) re-reads the pages and reports facts whose quote is gone.
// `url` + `xpath` must be one of the operator's source pages; `quote` is copied from the text
// `npm run research:check-source -- <url> [xpath] --full` prints (table rows are `cell | cell`)
export const evidenceFile = z.strictObject({
  verifiedAt: z.iso.date(),
  facts: z.array(
    z.strictObject({
      file: z.enum(evidenceFiles),
      // Where the value sits in that file, e.g. `tickets[3].priceNormal`, `luggage[0].fee`, `purchase[1].type`
      path: z.string().min(1),
      value: z.union([z.string(), z.number(), z.boolean()]),
      url: z.url(),
      xpath: z.string().nullish(),
      quote: z.string().min(3),
    }),
  ),
})

export const ticketsFile = z.strictObject({
  tickets: z.array(
    z.strictObject({
      category: z.enum(ticketCategories),
      name: localizedText,
      validity: optionalText,
      scope: optionalText,
      transportModes: modes,
      priceNormal: price,
      priceReduced: price,
      whereToBuy: optionalText,
      // The forms this ticket comes in (each one described in `media` below), most common first: the first is shown
      // by default under the ticket's "How to validate?"
      media: z.array(z.enum(ticketMediaTypes)).max(5).nullish(),
      // Keys of the shared dictionary (data/dictionary/ticket-pairs.json): how this ticket is started on each form it
      // comes in, one pair per medium. A form without a dictionary pair stays in `media` (never the same form in both);
      // the ticket card lists the pairs first, then those forms
      pairs: z.array(slug).max(5).nullish(),
      // The operator's own remarks on this ticket that no step covers, e.g. "An unused package can be refunded"
      notes: optionalText,
    }),
  ),
  // How a ride is started with a ticket of each form, the same for every ticket of that form
  media: z
    .array(
      z.strictObject({
        type: z.enum(ticketMediaTypes),
        // The operator's name for it, e.g. the app ("Transport GZM") or the city card ("Metrokarta")
        name: optionalText,
        // The action in 2–5 words, e.g. "Skasuj w kasowniku". Left out when the tickets use dictionary `pairs`: then
        // this entry only gives the operator's name for the form and a photo
        action: optionalText,
        // When to do it, e.g. "Zaraz po wejściu do pojazdu"
        when: optionalText,
        steps: z.array(localizedText).max(6).nullish(),
        // What the validator / reader looks like (a file in images/), shown in the step-by-step popup
        photo: z.strictObject({ image, caption: localizedText, alt: optionalText }).nullish(),
      }),
    )
    .max(4)
    .nullish(),
  luggage: z
    .array(
      z.strictObject({
        type: z.enum(luggageTypes).nullish(),
        item: localizedText,
        note: optionalText,
        transportModes: modes,
        // Empty when free of charge
        fee: price,
        // Replaces the fee display, e.g. "free off-peak"
        feeText: optionalText,
        conditions: optionalText,
        whereToBuy: optionalText,
      }),
    )
    .nullish(),
  rulesNote: optionalText,
  rulesUrl: url,
})

// A zone is referenced by its index in `items` (0 = first). A stop on the border of two zones lists both.
const zoneRef = z.number().int().nonnegative()
const diagramStop = z.strictObject({
  name: localizedText,
  zone: z.union([zoneRef, z.tuple([zoneRef, zoneRef])]),
})
// A place in exactly one zone (cluster tiles have no borders to straddle)
const diagramPlace = z.strictObject({ name: localizedText, zone: zoneRef })

// Schematic picture of the zones (not to scale). `rings`: concentric zones, drawn from `items` alone (also the
// default when an operator lists 2+ zones). `line`: places along one or more routes out of a hub, for operators
// whose zones follow lines (rail, suburban). `cluster`: one tile per zone listing its places, for patchwork systems
// where each city or municipality is its own zone (no centre, no route). `none`: draw nothing.
export const zoneDiagram = z.discriminatedUnion('type', [
  // `satellites`: zones outside the concentric order (an airport zone), drawn as small circles beside the rings
  z.strictObject({ type: z.literal('rings'), satellites: z.array(zoneRef).max(4).nullish() }),
  z.strictObject({ type: z.literal('none') }),
  z.strictObject({ type: z.literal('cluster'), places: z.array(diagramPlace).min(1) }),
  z.strictObject({
    type: z.literal('line'),
    hub: optionalText,
    // zones outside the route order (an airport): neutral and dashed, at the end of a line that stops there, or in
    // a separate row when no line does
    satellites: z.array(zoneRef).max(4).nullish(),
    lines: z
      .array(z.strictObject({ name: localizedText, stops: z.array(diagramStop).min(1) }))
      .min(1),
  }),
])

export const zonesFile = z
  .strictObject({
    enabled: z.boolean(),
    map: image.nullish(),
    items: z.array(z.strictObject({ name: localizedText, covers: optionalText })).nullish(),
    diagram: zoneDiagram.nullish(),
    noteTitle: optionalText,
    note: optionalText,
  })
  .superRefine((zones, ctx) => {
    const count = zones.items?.length ?? 0
    const diagram = zones.diagram
    if ((diagram?.type === 'line' || diagram?.type === 'cluster') && count === 0) {
      ctx.addIssue({ code: 'custom', path: ['diagram'], message: `A ${diagram.type} diagram needs the zones listed in "items"` })
    }
    const check = (zone: number, path: (string | number)[]) => {
      if (zone >= count) {
        ctx.addIssue({
          code: 'custom',
          path,
          message: `Zone ${zone} does not exist: "items" has ${count} (0 = the first)`,
        })
      }
    }
    if ((diagram?.type === 'rings' || diagram?.type === 'line') && diagram.satellites?.length) {
      const sats = diagram.satellites
      sats.forEach((zone, i) => check(zone, ['diagram', 'satellites', i]))
      if (new Set(sats).size !== sats.length) {
        ctx.addIssue({ code: 'custom', path: ['diagram', 'satellites'], message: 'A zone is listed twice' })
      }
      if (diagram.type === 'line' && sats.includes(0)) {
        ctx.addIssue({ code: 'custom', path: ['diagram', 'satellites'], message: 'Zone 0 holds the hub and cannot be a satellite' })
      }
      if (sats.length >= count) {
        ctx.addIssue({ code: 'custom', path: ['diagram', 'satellites'], message: 'At least one zone must stay in the rings' })
      }
    }
    if (diagram?.type === 'line') {
      diagram.lines.forEach((line, l) =>
        line.stops.forEach((stop, s) =>
          [stop.zone].flat().forEach((zone) => check(zone, ['diagram', 'lines', l, 'stops', s, 'zone'])),
        ),
      )
    }
    if (diagram?.type === 'cluster') {
      diagram.places.forEach((place, p) => check(place.zone, ['diagram', 'places', p, 'zone']))
    }
  })

export type LocalizedText = z.infer<typeof localizedText>
export type ImageRef = z.infer<typeof image>
export type CountryFile = z.infer<typeof countryFile>
export type VoivodeshipFile = z.infer<typeof voivodeshipFile>
export type OperatorFile = z.infer<typeof operatorFile>
export type CitiesFile = z.infer<typeof citiesFile>
export type EvidenceFile = z.infer<typeof evidenceFile>
export type PurchaseFile = z.infer<typeof purchaseFile>
export type TicketsFile = z.infer<typeof ticketsFile>
export type ZonesFile = z.infer<typeof zonesFile>

// The shared dictionary (data/dictionary/): the wording every operator uses for buying a ticket and starting a ride, so
// instructions do not drift between operators. Operators point at keys; texts are written once, here.

// A `<name>` in a text is replaced with the operator's value; `params` must list exactly the names the texts use
const placeholders = (text: string) => [...text.matchAll(/<([^<>]*)>/g)].map((match) => match[1])
const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...new Set(a)].sort().join() === [...new Set(b)].sort().join()

// A step of a channel: `kind` says whether it is buying the ticket or starting the ride (shown as [zakup] / [kasowanie]).
// `variants` replace the text when the operator offers only that way in (`only`), e.g. only the app, or only the website
const dictionaryStep = z.strictObject({
  kind: z.enum(stepKinds),
  text: dictionaryText,
  variants: z
    .array(z.strictObject({ only: z.enum(['app', 'web']), text: dictionaryText }))
    .max(2)
    .nullish(),
  // What the translator needs to know to keep the meaning (who acts, what the device is, why the wording is neutral)
  context: z.string().min(1).nullish(),
})

// A step of a ticket pair (the step list of the ticket card)
const pairStep = z.strictObject({ text: dictionaryText, context: z.string().min(1).nullish() })

// Why the entry exists and when it applies; read by the operator-research skill to pick or propose a key
const dictionaryGuard = {
  title: dictionaryText,
  useWhen: dictionaryText,
  doNotUseWhen: dictionaryText,
  // Briefing for the translator of the entry (all its texts)
  context: z.string().min(1),
}

// Purchase channels ("How to buy a ticket and start a ride"): one flat key per variant that behaves differently.
// Step kinds are not forced into buy-then-validate order: some flows interleave them on purpose (Start/Stop: tap in = buy,
// tap out = validate), and the entry's `context` says so
export const dictionaryChannelsFile = z.array(
  z
    .strictObject({
      key: slug,
      channel: z.enum(channelKinds),
      ...dictionaryGuard,
      params: z.array(z.enum(dictionaryParams)).nullish(),
      steps: z.array(dictionaryStep).min(1).max(6),
    })
    .superRefine((entry, ctx) => {
      for (const [index, step] of entry.steps.entries()) {
        for (const text of [step.text, ...(step.variants ?? []).map((variant) => variant.text)]) {
          if (!sameSet(placeholders(text.pl), placeholders(text.en)))
            ctx.addIssue({
              code: 'custom',
              path: ['steps', index],
              message: 'The Polish and English texts must use the same <placeholders>',
            })
        }
        const only = (step.variants ?? []).map((variant) => variant.only)
        if (new Set(only).size !== only.length)
          ctx.addIssue({
            code: 'custom',
            path: ['steps', index],
            message: 'Each variant "only" value can appear once',
          })
      }
      const used = new Set(
        entry.steps.flatMap((step) =>
          [step.text, ...(step.variants ?? []).map((variant) => variant.text)].flatMap((text) => [
            ...placeholders(text.pl),
            ...placeholders(text.en),
          ]),
        ),
      )
      const declared = new Set<string>(entry.params ?? [])
      for (const name of used)
        if (!declared.has(name))
          ctx.addIssue({
            code: 'custom',
            message: `"<${name}>" is used in a text but not in params`,
          })
      for (const name of declared)
        if (!used.has(name))
          ctx.addIssue({ code: 'custom', message: `params lists "${name}" but no text uses it` })
    }),
)

// Ticket pairs (ticket type x medium): the content of the ticket card — `action` and `when` (summary) and the steps.
// A pair may be `basedOn` another pair of the same medium: it inherits its texts and appends `appendSteps`
export const dictionaryPairsFile = z.array(
  z
    .strictObject({
      key: slug,
      ticketType: z.enum(ticketTypes),
      medium: z.enum(ticketMediaTypes),
      ...dictionaryGuard,
      basedOn: slug.nullish(),
      action: dictionaryText.nullish(),
      when: dictionaryText.nullish(),
      steps: z.array(pairStep).max(6).nullish(),
      appendSteps: z.array(pairStep).max(2).nullish(),
    })
    .superRefine((entry, ctx) => {
      for (const step of [...(entry.steps ?? []), ...(entry.appendSteps ?? [])])
        if (placeholders(step.text.pl).length || placeholders(step.text.en).length)
          ctx.addIssue({ code: 'custom', message: 'Ticket pairs take no <placeholders>' })
      if (entry.basedOn) {
        if (entry.steps || entry.action || entry.when)
          ctx.addIssue({
            code: 'custom',
            message: 'A pair with basedOn inherits action, when and steps; give only appendSteps',
          })
        if (!entry.appendSteps?.length)
          ctx.addIssue({ code: 'custom', message: 'A pair with basedOn needs appendSteps' })
      } else {
        if (!entry.action || !entry.steps?.length)
          ctx.addIssue({ code: 'custom', message: 'A pair needs action and steps (or basedOn)' })
        if (entry.appendSteps)
          ctx.addIssue({ code: 'custom', message: 'appendSteps only with basedOn' })
      }
    }),
)

// Terms that must be translated the same way everywhere (translator glossary)
export const dictionaryGlossaryFile = z.array(
  z.strictObject({ term: dictionaryText, context: z.string().min(1) }),
)

export type DictionaryChannelsFile = z.infer<typeof dictionaryChannelsFile>
export type DictionaryPairsFile = z.infer<typeof dictionaryPairsFile>
export type DictionaryGlossaryFile = z.infer<typeof dictionaryGlossaryFile>
