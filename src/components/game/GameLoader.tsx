'use client'

import { Gamepad2Icon } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import React, { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { GameMode } from '@/game/core/mode'
import type { GameState } from '@/game/core/state'
import { DEFAULT_MODE, MODES } from '@/game/modes'

// The game (canvas, spline library) is a separate chunk, loaded when the player opens it; no server render, it is all
// browser APIs
const GameCanvas = dynamic(() => import('./GameCanvas'), {
  ssr: false,
  loading: () => <div className="size-full rounded-lg border bg-card" />,
})

// The game takes the whole screen, as a column of limited size: a bigger board would be a different game
export function GameLoader() {
  const t = useTranslations('Game')
  const stateRef = useRef<GameState | null>(null)
  const [mode, setMode] = useState<GameMode>(DEFAULT_MODE)

  // A different vehicle is a different game: the run in progress is dropped, the new canvas starts a fresh one
  const pick = (id: string | undefined) => {
    const next = MODES.find((m) => m.id === id)
    if (!next || next === mode) return
    stateRef.current = null
    setMode(next)
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button size="lg" className="w-full sm:w-auto" />}>
        <Gamepad2Icon aria-hidden />
        {t('play')}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-dvh max-h-dvh max-w-none translate-x-0 translate-y-0 items-center overflow-hidden overscroll-none rounded-none p-2 ring-0 data-ending-style:scale-100 data-starting-style:scale-100 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t('title')}</DialogTitle>
        <div className="flex h-full max-h-[56rem] w-full max-w-md flex-col gap-2 sm:my-auto">
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[mode.id]}
            onValueChange={(value) => pick(value[0])}
            aria-label={t('vehicleLabel')}
            className="w-full"
          >
            {MODES.map((m) => (
              <ToggleGroupItem key={m.id} value={m.id} className="flex-1">
                {t(`vehicles.${m.id}.name`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="min-h-0 flex-1">
            <GameCanvas key={mode.id} stateRef={stateRef} mode={mode} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
