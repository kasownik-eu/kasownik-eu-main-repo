'use client'

import { useTranslations } from 'next-intl'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { GameMode } from '@/game/core/mode'
import { mulberry32 } from '@/game/core/rng'
import { createState, pointerDown, pointerMove, pointerUp, step, type GameState, type Phase } from '@/game/core/state'
import { tramMode } from '@/game/modes/tram'
import { drawGame } from '@/game/render/draw'
import { rasterizeMode, type Sprites } from '@/game/render/sprites'

const FIXED_STEP = 1 / 60
// A long frame (slow device, background tab) is not replayed in full
const MAX_FRAME = 0.1

// Draw a track with mouse, finger or pen: the tram follows it while the board scrolls under it
export default function GameCanvas({ mode = tramMode }: { mode?: GameMode }) {
  const t = useTranslations('Game')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<GameState | null>(null)
  const sprites = useRef<Sprites | null>(null)
  const paused = useRef(false)
  const [hud, setHud] = useState<{ phase: Phase; score: number }>({ phase: 'idle', score: 0 })

  const restart = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height } = canvas.getBoundingClientRect()
    state.current = createState(width, height, mulberry32((Math.random() * 2 ** 32) >>> 0))
    setHud({ phase: 'idle', score: 0 })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let accumulator = 0

    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      rasterizeMode(mode, dpr).then((s) => (sprites.current = s))
      if (!state.current) restart()
      else {
        state.current.width = width
        state.current.height = height
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const s = state.current
      const dt = Math.min(MAX_FRAME, (now - last) / 1000)
      last = now
      if (!s) return
      if (!paused.current) {
        accumulator += dt
        while (accumulator >= FIXED_STEP) {
          step(s, FIXED_STEP, mode)
          accumulator -= FIXED_STEP
        }
      }
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawGame(ctx, s, mode, sprites.current)
      setHud((h) => (h.phase === s.phase && h.score === s.score ? h : { phase: s.phase, score: s.score }))
    }
    raf = requestAnimationFrame(frame)

    // Switching tabs must not cost the run
    const pause = () => (paused.current = true)
    const resume = () => {
      paused.current = document.hidden
      last = performance.now()
    }
    const onVisibility = () => (document.hidden ? pause() : resume())
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', pause)
    window.addEventListener('focus', resume)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', pause)
      window.removeEventListener('focus', resume)
    }
  }, [mode, restart])

  const at = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { x: clientX - rect.left, y: clientY - rect.top }
  }
  const onDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!state.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const p = at(event.clientX, event.clientY)
    pointerDown(state.current, mode, p.x, p.y)
  }
  const onMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!state.current) return
    // Coalesced events keep fast strokes smooth on touch screens
    const events = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const e of events.length ? events : [event.nativeEvent]) {
      const p = at(e.clientX, e.clientY)
      pointerMove(state.current, mode, p.x, p.y)
    }
  }
  const onUp = () => state.current && pointerUp(state.current)

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t('canvasLabel')}
        data-state={hud.phase}
        data-score={hud.score}
        className="h-[70dvh] min-h-80 w-full cursor-crosshair touch-none rounded-lg border bg-card select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <Badge className="pointer-events-none absolute top-3 left-3 text-base" aria-live="off">
        {t('score', { score: hud.score })}
      </Badge>
      {hud.phase === 'idle' && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-lg font-medium text-muted-foreground">
          {t('hint')}
        </p>
      )}
      <Button variant="outline" className="absolute top-3 right-3" onClick={restart}>
        {t('restart')}
      </Button>
      <Dialog open={hud.phase === 'over'} onOpenChange={(open) => !open && restart()}>
        <DialogContent showCloseButton={false} className="gap-4 p-6">
          <DialogHeader>
            <DialogTitle>{t('gameOver')}</DialogTitle>
            <DialogDescription>{t('gameOverBody', { score: hud.score })}</DialogDescription>
          </DialogHeader>
          <Button size="lg" onClick={restart}>
            {t('playAgain')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
