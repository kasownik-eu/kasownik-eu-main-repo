import { InfoIcon, MapIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import React from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ZonesView } from '@/content'
import { cn } from '@/lib/utils'

import { Section, type SectionOwner } from './Section'
import { anchorOf } from './sections'
import { ZoneDiagram } from './ZoneDiagram'

type Props = {
  zones: ZonesView | null
  owner?: SectionOwner
  // anchorSuffix() of the operator
  suffix?: string
}

// Skipped for single-fare cities (`enabled: false`). Without any zone data a placeholder says so.
// The schematic first (rings share the row with the table, bands and chips are wide), then the zones as a table
export async function ZoneInfo({ zones, owner, suffix }: Props) {
  if (zones && !zones.enabled) return null

  const t = await getTranslations('ZoneInfo')

  if (!zones) {
    return (
      <Section id={anchorOf('zones', suffix)} title={t('title')} owner={owner}>
        <Alert role="note" className="px-4 py-3">
          <MapIcon aria-hidden="true" />
          <AlertTitle>{t('none')}</AlertTitle>
          <AlertDescription>{t('noneText')}</AlertDescription>
        </Alert>
      </Section>
    )
  }

  const beside = zones.diagram.type === 'rings'

  return (
    <Section id={anchorOf('zones', suffix)} title={t('title')} lead={t('lead')} owner={owner}>
      <div className={cn('grid grid-cols-1 gap-6', beside && 'md:grid-cols-[1.3fr_1fr]')}>
        <ZoneDiagram zones={zones} />

        {/* With very large text the two columns stand one under the other instead of running off the screen */}
        <div className="@container self-start overflow-hidden rounded-lg border">
          <Table className="text-base @max-[13rem]:block">
            <TableHeader className="bg-muted @max-[13rem]:hidden">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-11 px-3 text-muted-foreground">{t('zone')}</TableHead>
                <TableHead className="h-11 px-3 text-muted-foreground">{t('covers')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="@max-[13rem]:block">
              {zones.items.map((zone, index) => (
                <TableRow key={index} className="@max-[13rem]:block">
                  <TableHead
                    scope="row"
                    className="px-3 py-3 font-semibold whitespace-normal @max-[13rem]:block @max-[13rem]:h-auto @max-[13rem]:pb-0"
                  >
                    {zone.name}
                  </TableHead>
                  <TableCell className="px-3 py-3 whitespace-normal @max-[13rem]:block @max-[13rem]:pt-1">
                    {zone.covers}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {zones.note && (
        <Alert role="note" className="mt-4 px-4 py-3">
          <InfoIcon aria-hidden="true" />
          <AlertTitle>{zones.noteTitle || t('noteTitle')}</AlertTitle>
          <AlertDescription>{zones.note}</AlertDescription>
        </Alert>
      )}
    </Section>
  )
}
