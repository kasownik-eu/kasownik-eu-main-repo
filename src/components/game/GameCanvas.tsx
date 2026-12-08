'use client'

import { Heart } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { recordScore, type Result } from '@/game/core/highScore'
import type { GameMode } from '@/game/core/mode'
import { mulberry32 } from '@/game/core/rng'
import {
  createState,
  LIFE_EVERY,
  LIVES,
  pointerDown,
  pointerMove,
  pointerUp,
  respawn,
  step,
  type GameState,
  type Phase,
} from '@/game/core/state'
import { tramMode } from '@/game/modes/tram'
import { drawGame } from '@/game/render/draw'
import { rasterizeMode, type Sprites } from '@/game/render/sprites'

const FIXED_STEP = 1 / 60
// A long frame (slow device, background tab) is not replayed in full
const MAX_FRAME = 0.1

type Hud = { phase: Phase; score: number; lives: number; reason: GameState['reason'] }
const START_HUD: Hud = { phase: 'idle', score: 0, lives: LIVES, reason: null }

// Draw a track with mouse, finger or pen: the tram follows it while the board scrolls under it
export default function GameCanvas({ mode = tramMode }: { mode?: GameMode }) {
  const t = useTranslations('Game')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<GameState | null>(null)
  const sprites = useRef<Sprites | null>(null)
  const paused = useRef(false)
  // The game whose score is already recorded
  const recorded = useRef<GameState | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  // Last known place of the cursor or finger on the canvas, and where the latest "+1 life" appeared
  const cursor = useRef({ x: 0, y: 0 })
  const [pop, setPop] = useState<{ key: number; x: number; y: number } | null>(null)
  const [hud, setHud] = useState<Hud>(START_HUD)

  const restart = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height } = canvas.getBoundingClientRect()
    state.current = createState(width, height, mulberry32((Math.random() * 2 ** 32) >>> 0))
    setHud(START_HUD)
    setPop(null)
  }, [])

  // The frame loop picks the new phase up
  const nextLife = () => state.current && respawn(state.current, mode)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let accumulator = 0
    // Hearts already announced in this game
    let game: GameState | null = null
    let hearts = 0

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

    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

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
      if (game !== s) {
        game = s
        hearts = 0
      }
      const earned = Math.floor(s.score / LIFE_EVERY)
      if (earned > hearts) {
        hearts = earned
        // Above and right of the cursor, so a finger does not cover it, and never off the board
        setPop({
          key: earned,
          x: Math.max(0, Math.min(s.width - 80, cursor.current.x + 16)),
          y: Math.max(0, Math.min(s.height - 40, cursor.current.y - 56)),
        })
      }
      if (s.phase === 'over' && recorded.current !== s) {
        recorded.current = s
        setResult(recordScore(mode.id, s.score))
      }
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawGame(ctx, s, mode, sprites.current, still.matches ? 0 : now / 1000)
      setHud((h) =>
        h.phase === s.phase && h.score === s.score && h.lives === s.lives
          ? h
          : { phase: s.phase, score: s.score, lives: s.lives, reason: s.reason },
      )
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
    cursor.current = p
    pointerDown(state.current, p.x, p.y)
  }
  const onMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!state.current) return
    // Coalesced events keep fast strokes smooth on touch screens
    const events = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const e of events.length ? events : [event.nativeEvent]) {
      const p = at(e.clientX, e.clientY)
      cursor.current = p
      pointerMove(state.current, p.x, p.y)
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
        data-lives={hud.lives}
        className="h-[70dvh] min-h-80 w-full cursor-crosshair touch-none rounded-lg border bg-card select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1">
        <div className="flex gap-2">
          <Badge className="flex-auto text-base" aria-live="off">
            {t('score', { score: hud.score })}
          </Badge>
          <Badge variant="secondary" className="flex-auto gap-1 text-base">
            <Heart className="fill-red-600 text-red-600" aria-hidden />
            <span aria-hidden>{hud.lives}</span>
            <span className="sr-only">{t('lives', { lives: hud.lives })}</span>
          </Badge>
        </div>
        <Badge variant="outline" className="w-full bg-card">
          {t('nextLife', { coins: LIFE_EVERY - (hud.score % LIFE_EVERY) })}
        </Badge>
      </div>
      {/* The key replays the animation for every heart earned */}
      {pop && (
        <Badge
          key={pop.key}
          style={{ left: pop.x, top: pop.y }}
          variant="secondary"
          className="pointer-events-none absolute animate-out gap-1 text-2xl delay-700 duration-700 fill-mode-forwards fade-out slide-out-to-top-8"
        >
          +1
          <Heart className="fill-red-600 text-red-600" aria-hidden />
        </Badge>
      )}
      {hud.phase === 'idle' && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-lg font-medium text-muted-foreground">
          {t('hint')}
        </p>
      )}
      <Button variant="outline" className="absolute top-3 right-3" onClick={restart}>
        {t('restart')}
      </Button>
      {/* Only the button closes it: the next round starts when the player says so */}
      <Dialog open={hud.phase === 'dead'}>
        <DialogContent showCloseButton={false} className="gap-4 p-6">
          <DialogHeader>
            <DialogTitle>{t('lifeLost')}</DialogTitle>
            <DialogDescription>
              {t('lifeLostBody', { reason: hud.reason ?? 'front', lives: hud.lives })}
            </DialogDescription>
          </DialogHeader>
          <Button size="lg" onClick={nextLife}>
            {t('tryAgain')}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={hud.phase === 'over'} onOpenChange={(open) => !open && restart()}>
        <DialogContent showCloseButton={false} className="gap-4 p-6">
          <DialogHeader>
            <DialogTitle>{t('gameOver')}</DialogTitle>
            <DialogDescription>{t('gameOverBody', { score: hud.score, reason: hud.reason ?? 'front' })}</DialogDescription>
            {result && (
              <p className="font-medium">{t(result.isRecord ? 'newRecord' : 'best', { score: result.best })}</p>
            )}
          </DialogHeader>
          <Button size="lg" onClick={restart}>
            {t('playAgain')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
