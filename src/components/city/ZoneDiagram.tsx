import { getTranslations } from 'next-intl/server'
import React from 'react'

import type { ZonesView } from '@/content'

type Diagram = NonNullable<ZonesView['diagram']>
type Item = NonNullable<ZonesView['items']>[number]

// Zones are a ramp of the brand colour, darkest = first zone. Meaning never rests on colour alone: every zone also
// carries its number, and the table next to the diagram says the same in words.
const shade = (index: number, count: number) => Math.round(100 - (index / Math.max(count - 1, 1)) * 75)
const zoneColor = (index: number, count: number) =>
  `color-mix(in srgb, var(--primary) ${shade(index, count)}%, var(--background))`
const onZone = (index: number, count: number) =>
  shade(index, count) >= 55 ? 'text-primary-foreground' : 'text-foreground'

// What to draw when the operator did not say: 2+ zones are drawn as rings, nothing else is known about them
export const resolveDiagram = (zones: ZonesView): Diagram | null => {
  if (zones.diagram) return zones.diagram.type === 'none' ? null : zones.diagram
  return (zones.items?.length ?? 0) >= 2 ? { type: 'rings' } : null
}

const Legend = ({ items, zoneLabel }: { items: Item[]; zoneLabel: string }) => (
  <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
    {items.map((item, index) => (
      <li key={index} className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`grid size-6 place-items-center rounded-full border text-xs font-semibold ${onZone(index, items.length)}`}
          style={{ background: zoneColor(index, items.length) }}
        >
          {index + 1}
        </span>
        <span>
          <span className="sr-only">{zoneLabel} </span>
          {item.name}
        </span>
      </li>
    ))}
  </ol>
)

// Concentric zones, the first in the middle. Equal ring widths: it is a schematic, not a measured picture
function Rings({ items, alt }: { items: Item[]; alt: string }) {
  const size = 200
  const centre = size / 2
  const radius = 96
  const count = items.length
  const radiusOf = (index: number) => (radius * (index + 1)) / count
  const font = Math.min(9, radius / count - 1)

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={alt} className="mx-auto w-full max-w-sm">
      {items
        .map((_, index) => index)
        .reverse()
        .map((index) => (
          <circle
            key={index}
            cx={centre}
            cy={centre}
            r={radiusOf(index)}
            fill={zoneColor(index, count)}
            stroke="var(--background)"
            strokeWidth={1.5}
          />
        ))}
      {items.map((_, index) => (
        <text
          key={index}
          x={centre}
          y={index === 0 ? centre : centre - (radiusOf(index) + radiusOf(index - 1)) / 2}
          fontSize={font}
          fontWeight={600}
          textAnchor="middle"
          dominantBaseline="central"
          className={`fill-current ${onZone(index, count)}`}
        >
          {index + 1}
        </text>
      ))}
    </svg>
  )
}

// One tile per zone with the places that belong to it. The tiles do not touch or point anywhere: a patchwork
// system (each city its own zone) has no centre and no route, so there is nothing honest to draw but the grouping
function Cluster({
  diagram,
  items,
  zoneLabel,
}: {
  diagram: Extract<Diagram, { type: 'cluster' }>
  items: Item[]
  zoneLabel: string
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => {
        const places = diagram.places.filter((place) => place.zone === index)
        return (
          <li key={index} className="rounded-lg border bg-background p-3">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${onZone(index, items.length)}`}
                style={{ background: zoneColor(index, items.length) }}
              >
                {index + 1}
              </span>
              <span className="text-sm font-semibold">
                <span className="sr-only">{zoneLabel} </span>
                {item.name}
              </span>
            </div>
            {places.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">{places.map((place) => place.name).join(', ')}</p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type Stop = { name: string; zone: number | number[] }

// Places along routes out of a hub: a dot per place, the rail takes the colour of the zone it runs in. A place on the
// border of two zones has a split dot. Vertical on a phone, horizontal from `md`
function Lines({
  diagram,
  items,
  hub,
  zoneLabel,
}: {
  diagram: Extract<Diagram, { type: 'line' }>
  items: Item[]
  hub: string
  zoneLabel: string
}) {
  const count = items.length
  const colorOf = (zone: number) => zoneColor(zone, count)

  return (
    <div className="space-y-8">
      {diagram.lines.map((line, lineIndex) => {
        const stops: Stop[] = [{ name: diagram.hub || hub, zone: 0 }, ...line.stops]
        return (
          <div key={lineIndex}>
            <h3 className="mb-4 text-base font-semibold">{line.name}</h3>
            <ol className="flex flex-col md:flex-row">
              {stops.map((stop, stopIndex) => {
                const zones = [stop.zone].flat()
                const first = zones[0]
                const last = zones[zones.length - 1]
                const dot =
                  zones.length > 1
                    ? `linear-gradient(90deg, ${colorOf(first)} 50%, ${colorOf(last)} 50%)`
                    : colorOf(first)
                return (
                  <li
                    key={stopIndex}
                    className="relative flex min-h-14 items-start gap-3 md:min-h-0 md:flex-1 md:flex-col md:gap-2"
                  >
                    {stopIndex < stops.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 left-2 h-full w-1 -translate-x-1/2 md:h-1 md:w-full md:translate-x-0 md:-translate-y-1/2"
                        style={{ background: colorOf(last) }}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="relative z-10 mt-0.5 size-4 shrink-0 rounded-full border-2 border-foreground/40"
                      style={{ background: dot }}
                    />
                    <span className="text-sm leading-tight">
                      {stop.name}
                      <span className="block text-xs text-muted-foreground">
                        {zoneLabel} {zones.map((zone) => zone + 1).join(' / ')}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        )
      })}
    </div>
  )
}

// Schematic of the zones with a legend and a "not to scale" line. Renders nothing when there is nothing to draw
export async function ZoneDiagram({ zones }: { zones: ZonesView }) {
  const diagram = resolveDiagram(zones)
  const items = zones.items ?? []
  if (!diagram || diagram.type === 'none' || items.length === 0) return null

  const t = await getTranslations('ZoneInfo')

  return (
    <figure className="rounded-xl border bg-card p-4">
      {diagram.type === 'rings' ? (
        <Rings items={items} alt={t('diagramAlt')} />
      ) : diagram.type === 'cluster' ? (
        <Cluster diagram={diagram} items={items} zoneLabel={t('zone')} />
      ) : (
        <Lines diagram={diagram} items={items} hub={t('hub')} zoneLabel={t('zone')} />
      )}
      {diagram.type !== 'cluster' && <Legend items={items} zoneLabel={t('zone')} />}
      <figcaption className="mt-3 text-sm text-muted-foreground">{t('diagramCaption')}</figcaption>
    </figure>
  )
}
