import React from 'react'

import { Badge } from '@/components/ui/badge'

// Line numbers as on the front of a vehicle: often all a traveller sees of it
export const LineBadges = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((line, index) => (
      <React.Fragment key={line}>
        {index > 0 && ' '}
        <Badge className="h-auto min-w-7 rounded-md bg-foreground px-1 align-baseline text-base leading-snug font-bold text-background">
          {line}
        </Badge>
      </React.Fragment>
    ))}
  </>
)
