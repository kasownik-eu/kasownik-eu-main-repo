import { getTranslations } from 'next-intl/server'
import React from 'react'

import type { ZonesView } from '@/content'

type Diagram = NonNullable<ZonesView['diagram']>
type Item = NonNullable<ZonesView['items']>[number]

// Zones are a ramp of the brand colour, darkest = innermost. Meaning never rests on colour alone: every zone also
// carries its number, and the table next to the diagram says the same in words.
const shade = (rank: number, count: number) => Math.round(100 - (rank / Math.max(count - 1, 1)) * 75)
const mix = (percent: number) => `color-mix(in srgb, var(--primary) ${percent}%, var(--background))`

type Paint = {
  isSatellite: (zone: number) => boolean
  background: (zone: number) => string
  text: (zone: number) => string
}

// `satellites`: zones outside the ramp (airport), neutral and dashed
const makePaint = (count: number, satellites: number[] = []): Paint => {
  const rings = Array.from({ length: count }, (_, zone) => zone).filter((zone) => !satellites.includes(zone))
  const percent = (zone: number) => shade(rings.indexOf(zone), rings.length)
  return {
    isSatellite: (zone) => satellites.includes(zone),
    background: (zone) => (satellites.includes(zone) ? 'var(--muted)' : mix(percent(zone))),
    text: (zone) => (!satellites.includes(zone) && percent(zone) >= 55 ? 'text-primary-foreground' : 'text-foreground'),
  }
}

// What to draw when the operator did not say: 2+ zones are drawn as rings, nothing else is known about them
export const resolveDiagram = (zones: ZonesView): Diagram | null => {
  if (zones.diagram) return zones.diagram.type === 'none' ? null : zones.diagram
  return (zones.items?.length ?? 0) >= 2 ? { type: 'rings' } : null
}

const Badge = ({ zone, paint, className = 'size-6 text-xs' }: { zone: number; paint: Paint; className?: string }) => (
  <span
    aria-hidden="true"
    className={`grid shrink-0 place-items-center rounded-full border font-semibold ${
      paint.isSatellite(zone) ? 'border-dashed border-foreground/50' : ''
    } ${paint.text(zone)} ${className}`}
    style={{ background: paint.background(zone) }}
  >
    {zone + 1}
  </span>
)

const Legend = ({ items, paint, zoneLabel }: { items: Item[]; paint: Paint; zoneLabel: string }) => (
  <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
    {items.map((item, zone) => (
      <li key={zone} className="flex items-center gap-2">
        <Badge zone={zone} paint={paint} />
        <span>
          <span className="sr-only">{zoneLabel} </span>
          {item.name}
        </span>
      </li>
    ))}
  </ol>
)

// Concentric zones, the first in the middle. Equal ring widths: it is a schematic, not a measured picture.
// Satellites (an airport zone) sit outside the rings as small dashed circles, up to four in the corners
function Rings({ diagram, items, paint, alt }: { diagram: Extract<Diagram, { type: 'rings' }>; items: Item[]; paint: Paint; alt: string }) {
  const size = 200
  const centre = size / 2
  const radius = 84
  const satellites = diagram.satellites ?? []
  const rings = items.map((_, zone) => zone).filter((zone) => !satellites.includes(zone))
  const radiusOf = (rank: number) => (radius * (rank + 1)) / rings.length
  const font = Math.min(9, radius / rings.length - 1)
  const corners = [
    [size - 20, 20],
    [size - 20, size - 20],
    [20, 20],
    [20, size - 20],
  ]

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={alt} className="mx-auto w-full max-w-sm">
      {[...rings].reverse().map((zone) => (
        <circle
          key={zone}
          cx={centre}
          cy={centre}
          r={radiusOf(rings.indexOf(zone))}
          fill={paint.background(zone)}
          stroke="var(--background)"
          strokeWidth={1.5}
        />
      ))}
      {rings.map((zone, rank) => (
        <text
          key={zone}
          x={centre}
          y={rank === 0 ? centre : centre - (radiusOf(rank) + radiusOf(rank - 1)) / 2}
          fontSize={font}
          fontWeight={600}
          textAnchor="middle"
          dominantBaseline="central"
          className={`fill-current ${paint.text(zone)}`}
        >
          {zone + 1}
        </text>
      ))}
      {satellites.map((zone, i) => (
        <g key={zone}>
          <circle
            cx={corners[i][0]}
            cy={corners[i][1]}
            r={15}
            fill={paint.background(zone)}
            stroke="var(--foreground)"
            strokeOpacity={0.5}
            strokeDasharray="3 2"
          />
          <text
            x={corners[i][0]}
            y={corners[i][1]}
            fontSize={11}
            fontWeight={600}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-current text-foreground"
          >
            {zone + 1}
          </text>
        </g>
      ))}
    </svg>
  )
}

// Patchwork systems (each city its own zone): a section per zone (badge + name) with its places as chips in the
// zone's colour. The chips only group places, they say nothing about where the cities lie. Sections flow into two
// balanced columns from `md`
function Chips({ diagram, items, paint, zoneLabel }: { diagram: Extract<Diagram, { type: 'cluster' }>; items: Item[]; paint: Paint; zoneLabel: string }) {
  return (
    <ol className="md:columns-2 md:gap-x-8">
      {items.map((item, zone) => {
        const places = diagram.places.filter((place) => place.zone === zone)
        return (
          <li key={zone} className="mb-6 min-w-0 break-inside-avoid">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Badge zone={zone} paint={paint} />
              <span className="sr-only">{zoneLabel} </span>
              {item.name}
            </div>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {places.map((place, k) => (
                <li
                  key={k}
                  className={`rounded-full border px-2.5 py-0.5 text-xs ${paint.text(zone)}`}
                  style={{ background: paint.background(zone) }}
                >
                  {place.name}
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

// A route as a bar of zone blocks, in the order a rider meets them, each listing the places inside. A place on the
// border of two zones is listed in both (dashed). Stacked on a phone, side by side from `md`. Zones are the
// subject here, not the route: no rail, no dots.
// Satellites (an airport zone) are neutral and dashed: at the end of every line that has a stop in them, and, when no
// line does, once in a separate "outside the routes" row (named, with what it covers)
function Bands({
  diagram,
  items,
  paint,
  hub,
  zoneLabel,
  outsideLabel,
}: {
  diagram: Extract<Diagram, { type: 'line' }>
  items: Item[]
  paint: Paint
  hub: string
  zoneLabel: string
  outsideLabel: string
}) {
  const reached = new Set(diagram.lines.flatMap((line) => line.stops.flatMap((stop) => [stop.zone].flat())))
  const detached = (diagram.satellites ?? []).filter((zone) => !reached.has(zone))
  const frame = (zone: number) => (paint.isSatellite(zone) ? 'border border-dashed border-foreground/50' : '')

  return (
    <div className="space-y-6">
      {diagram.lines.map((line, lineIndex) => {
        const places = [
          { name: diagram.hub || hub, zones: [0], start: true },
          ...line.stops.map((stop) => ({ name: stop.name, zones: [stop.zone].flat(), start: false })),
        ]
        // satellites last, the rest in the order a rider meets them
        const order = [...new Set(places.flatMap((place) => place.zones))].sort(
          (a, b) => Number(paint.isSatellite(a)) - Number(paint.isSatellite(b)),
        )
        return (
          <div key={lineIndex}>
            <h3 className="mb-3 text-base font-semibold">{line.name}</h3>
            <ol className="flex flex-col gap-1 md:flex-row">
              {order.map((zone) => {
                const inZone = places.filter((place) => place.zones.includes(zone))
                return (
                  <li
                    key={zone}
                    className={`rounded-lg p-3 md:basis-0 ${paint.text(zone)} ${frame(zone)}`}
                    style={{ background: paint.background(zone), flexGrow: inZone.length }}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className="sr-only">{zoneLabel} </span>
                      <span aria-hidden="true" className="opacity-70">
                        {zone + 1}
                      </span>
                      {items[zone].name}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {inZone.map((place, k) => (
                        <li
                          key={k}
                          className={`rounded-full border bg-background/70 px-2.5 py-0.5 text-xs text-foreground ${
                            place.zones.length > 1 ? 'border-dashed border-foreground/60' : 'border-transparent'
                          } ${place.start ? 'font-semibold' : ''}`}
                        >
                          {place.name}
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ol>
          </div>
        )
      })}
      {detached.length > 0 && (
        <div>
          <h3 className="mb-3 text-base font-semibold">{outsideLabel}</h3>
          <ul className="flex flex-col gap-1 md:flex-row">
            {detached.map((zone) => (
              <li
                key={zone}
                className={`rounded-lg p-3 md:basis-0 md:grow ${paint.text(zone)} ${frame(zone)}`}
                style={{ background: paint.background(zone) }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="sr-only">{zoneLabel} </span>
                  <span aria-hidden="true" className="opacity-70">
                    {zone + 1}
                  </span>
                  {items[zone].name}
                </div>
                {items[zone].covers && <p className="mt-2 text-xs">{items[zone].covers}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Schematic of the zones with a legend and a "not to scale" line. Renders nothing when there is nothing to draw
export async function ZoneDiagram({ zones }: { zones: ZonesView }) {
  const diagram = resolveDiagram(zones)
  const items = zones.items ?? []
  if (!diagram || diagram.type === 'none' || items.length === 0) return null

  const t = await getTranslations('ZoneInfo')
  const paint = makePaint(items.length, diagram.type === 'rings' || diagram.type === 'line' ? (diagram.satellites ?? []) : [])

  return (
    <figure className="rounded-xl border bg-card p-4">
      {diagram.type === 'rings' ? (
        <Rings diagram={diagram} items={items} paint={paint} alt={t('diagramAlt')} />
      ) : diagram.type === 'cluster' ? (
        <Chips diagram={diagram} items={items} paint={paint} zoneLabel={t('zone')} />
      ) : (
        <Bands diagram={diagram} items={items} paint={paint} hub={t('hub')} zoneLabel={t('zone')} outsideLabel={t('outsideRoutes')} />
      )}
      {diagram.type === 'rings' && <Legend items={items} paint={paint} zoneLabel={t('zone')} />}
      <figcaption className="mt-3 text-sm text-muted-foreground">{t('diagramCaption')}</figcaption>
    </figure>
  )
}
