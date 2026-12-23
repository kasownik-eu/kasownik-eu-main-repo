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

import { Section, type SectionOwner } from './Section'
import { ZoneDiagram } from './ZoneDiagram'

type Props = {
  zones: ZonesView | null
  owner?: SectionOwner
}

// Skipped for single-fare cities (`enabled: false`). Without any zone data a placeholder says so.
// The schematic first (rings share the row with the table, bands and chips are wide), then the zones as a table
export async function ZoneInfo({ zones, owner }: Props) {
  if (zones && !zones.enabled) return null

  const t = await getTranslations('ZoneInfo')

  if (!zones) {
    return (
      <Section id="zones" title={t('title')} owner={owner}>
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
    <Section id="zones" title={t('title')} lead={t('lead')} owner={owner}>
      <div className={beside ? 'grid gap-6 md:grid-cols-[1.3fr_1fr]' : 'grid gap-6'}>
        <ZoneDiagram zones={zones} />

        <div className="self-start overflow-hidden rounded-lg border">
          <Table className="text-base">
            <TableHeader className="bg-muted">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-11 px-3 text-muted-foreground">{t('zone')}</TableHead>
                <TableHead className="h-11 px-3 text-muted-foreground">{t('covers')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {zones.items.map((zone, index) => (
                <TableRow key={index}>
                  <TableHead scope="row" className="px-3 py-3 font-semibold whitespace-normal">
                    {zone.name}
                  </TableHead>
                  <TableCell className="px-3 py-3 whitespace-normal">{zone.covers}</TableCell>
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
