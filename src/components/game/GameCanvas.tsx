'use client'

import { Heart, Hourglass, Ticket, Volume2, VolumeX, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { type RefObject, useCallback, useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { loadMuted, saveMuted } from '@/game/audio/mute'
import { createAudio, type Audio } from '@/game/audio/sounds'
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
import { pointAt } from '@/game/core/track'
import { DEFAULT_MODE } from '@/game/modes'
import { drawGame } from '@/game/render/draw'
import { rasterizeMode, type Sprites } from '@/game/render/sprites'

const FIXED_STEP = 1 / 60
// A long frame (slow device, background tab) is not replayed in full
const MAX_FRAME = 0.1
// Between the nose of the train and the power-up timers, clear of the track and the glow
const TIMER_GAP = 22
// On touch screens the pen draws this far above the finger, so the finger does not hide it
const PEN_OFFSET = 60
// The content is drawn at this scale, so the same board shows more of the world
const ZOOM = 0.75
// A phone held sideways is too low to play on: the game waits (the same query shows the notice below)
const SIDEWAYS = '(orientation: landscape) and (pointer: coarse) and (max-height: 500px)'

type Hud = {
  phase: Phase
  score: number
  lives: number
  reason: GameState['reason']
  slow: number
  star: number
}
const START_HUD: Hud = { phase: 'idle', score: 0, lives: LIVES, reason: null, slow: 0, star: 0 }

// Draw a track with mouse, finger or pen: the tram follows it while the board scrolls under it
// `stateRef` is owned by the caller, so that a run survives closing the game
export default function GameCanvas({
  stateRef,
  mode = DEFAULT_MODE,
}: {
  stateRef: RefObject<GameState | null>
  mode?: GameMode
}) {
  const t = useTranslations('Game')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sprites = useRef<Sprites | null>(null)
  const timersRef = useRef<HTMLDivElement>(null)
  const paused = useRef(false)
  // No server render (GameLoader), so the saved choice can be read right away
  const [muted, setMuted] = useState(loadMuted)
  const audio = useRef<Audio | null>(null)
  const toggleMuted = () => {
    const next = !muted
    audio.current?.setMuted(next)
    setMuted(next)
    saveMuted(next)
  }
  // A run that was closed halfway waits for the next touch
  const held = useRef(false)
  const [waiting, setWaiting] = useState(false)
  const touch = useRef(false)
  // The game whose score is already recorded
  const recorded = useRef<GameState | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  // Last known place of the cursor or finger on the canvas, and where the latest "+1 life" appeared
  const cursor = useRef({ x: 0, y: 0 })
  const [pop, setPop] = useState<{ key: number; x: number; y: number } | null>(null)
  const [hud, setHud] = useState<Hud>(START_HUD)

  const reason = (why: GameState['reason']) => t(`vehicles.${mode.id}.reason.${why ?? 'front'}`)

  const restart = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // Layout size: unlike the bounding box, not affected by the opening animation
    const width = canvas.clientWidth / ZOOM
    const height = canvas.clientHeight / ZOOM
    held.current = false
    setWaiting(false)
    stateRef.current = createState(width, height, mulberry32((Math.random() * 2 ** 32) >>> 0))
    setHud(START_HUD)
    setPop(null)
  }, [stateRef])

  // The frame loop picks the new phase up
  const nextLife = () => stateRef.current && respawn(stateRef.current, mode)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let accumulator = 0
    // Hearts already announced in this game
    let game: GameState | null = null
    let hearts = 0

    // Created after the Play press, which already was a gesture; the first stroke unlocks it if the browser insists
    audio.current = createAudio(loadMuted())
    const sideways = window.matchMedia(SIDEWAYS)
    if (stateRef.current?.phase === 'running') {
      pointerUp(stateRef.current)
      held.current = true
    }

    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const { clientWidth, clientHeight } = canvas
      if (!clientWidth || !clientHeight || sideways.matches) return
      const width = clientWidth / ZOOM
      const height = clientHeight / ZOOM
      canvas.width = Math.round(clientWidth * dpr)
      canvas.height = Math.round(clientHeight * dpr)
      rasterizeMode(mode, dpr * ZOOM).then((s) => (sprites.current = s))
      if (!stateRef.current) restart()
      else {
        stateRef.current.width = width
        stateRef.current.height = height
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)

    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const s = stateRef.current
      const dt = Math.min(MAX_FRAME, (now - last) / 1000)
      last = now
      if (!s) return
      setWaiting(held.current)
      if (!paused.current && !held.current && !sideways.matches) {
        accumulator += dt
        while (accumulator >= FIXED_STEP) {
          step(s, FIXED_STEP, mode)
          accumulator -= FIXED_STEP
        }
      }
      // Also while paused or waiting: a late event must not be heard in the next round
      if (s.events.length) {
        for (const event of s.events) audio.current?.play(event)
        s.events.length = 0
      }
      // The ticket sounds while its effect lasts, and not while the game waits
      audio.current?.loop(
        'ticket',
        s.starFor > 0 && s.phase === 'running' && !paused.current && !held.current,
      )
      if (game !== s) {
        game = s
        hearts = Math.floor(s.score / LIFE_EVERY)
      }
      const earned = Math.floor(s.score / LIFE_EVERY)
      if (earned > hearts) {
        hearts = earned
        // Above and right of the cursor, so a finger does not cover it, and never off the board
        setPop({
          key: earned,
          x: Math.max(0, Math.min((s.width - 80) * ZOOM, cursor.current.x * ZOOM + 16)),
          y: Math.max(0, Math.min((s.height - 40) * ZOOM, cursor.current.y * ZOOM - 56)),
        })
      }
      if (s.phase === 'over' && recorded.current !== s) {
        recorded.current = s
        setResult(recordScore(mode.id, s.score))
      }
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(dpr * ZOOM, 0, 0, dpr * ZOOM, 0, 0)
      drawGame(ctx, s, mode, sprites.current, still.matches ? 0 : now / 1000)
      const timers = timersRef.current
      if (timers && (s.slowFor > 0 || s.starFor > 0)) {
        const nose = pointAt(s.track, s.headD)
        const { offsetWidth: w, offsetHeight: h } = timers
        // Right of the nose, or left of it near the right edge, and never off the board
        const noseX = nose.x * ZOOM
        const x = noseX + TIMER_GAP + w > s.width * ZOOM ? noseX - TIMER_GAP - w : noseX + TIMER_GAP
        const y = Math.max(0, Math.min(s.height * ZOOM - h, (nose.y - s.scrollY) * ZOOM - h / 2))
        timers.style.transform = `translate(${x}px, ${y}px)`
      }
      // Whole seconds, so the HUD is not redrawn every frame
      const slow = Math.ceil(s.slowFor)
      const star = Math.ceil(s.starFor)
      // Where the pen is, above the finger
      if (touch.current && s.pointer) {
        ctx.beginPath()
        ctx.arc(s.pointer.x, s.pointer.y, 8, 0, 2 * Math.PI)
        ctx.strokeStyle = mode.track.rail
        ctx.lineWidth = 2
        ctx.stroke()
      }
      setHud((h) =>
        h.phase === s.phase &&
        h.score === s.score &&
        h.lives === s.lives &&
        h.slow === slow &&
        h.star === star
          ? h
          : { phase: s.phase, score: s.score, lives: s.lives, reason: s.reason, slow, star },
      )
    }
    raf = requestAnimationFrame(frame)

    // Switching tabs must not cost the run
    // The frame loop does not run in a hidden tab, so the loop sound is stopped here; it starts again with the frame
    const pause = () => {
      paused.current = true
      audio.current?.loop('ticket', false)
    }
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
      audio.current?.close()
      audio.current = null
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', pause)
      window.removeEventListener('focus', resume)
    }
  }, [mode, restart, stateRef])

  const at = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const offset = touch.current ? PEN_OFFSET : 0
    return {
      x: (clientX - rect.left) / ZOOM,
      y: Math.max(0, clientY - rect.top - offset) / ZOOM,
    }
  }
  const onDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!stateRef.current) return
    audio.current?.unlock()
    touch.current = event.pointerType === 'touch'
    held.current = false
    setWaiting(false)
    event.currentTarget.setPointerCapture(event.pointerId)
    const p = at(event.clientX, event.clientY)
    cursor.current = p
    pointerDown(stateRef.current, p.x, p.y)
  }
  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!stateRef.current) return
    // Coalesced events keep fast strokes smooth on touch screens
    const events = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const e of events.length ? events : [event.nativeEvent]) {
      const p = at(e.clientX, e.clientY)
      cursor.current = p
      pointerMove(stateRef.current, p.x, p.y)
    }
  }
  const onUp = () => stateRef.current && pointerUp(stateRef.current)

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Above the board, not on it: the top edge is where the game is lost */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 items-center gap-1">
          <Badge className="h-8 px-3 text-base" aria-live="off">
            {t('score', { score: hud.score })}
          </Badge>
          <Badge variant="secondary" className="relative h-8 gap-1 px-3 text-base">
            {/* The tile fills up on the way to the next heart */}
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 bg-red-600/25 transition-[width] duration-300"
              style={{ width: `${((hud.score % LIFE_EVERY) / LIFE_EVERY) * 100}%` }}
            />
            <Heart className="relative fill-red-600 text-red-600" aria-hidden />
            <span className="relative" aria-hidden>
              {hud.lives}
            </span>
            <span className="sr-only">
              {t('lives', { lives: hud.lives })}.{' '}
              {t('nextLife', { coins: LIFE_EVERY - (hud.score % LIFE_EVERY) })}
            </span>
          </Badge>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button variant="outline" onClick={restart}>
            {t('restart')}
          </Button>
          <Button variant="outline" size="icon" aria-pressed={muted} onClick={toggleMuted}>
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            <span className="sr-only">{t(muted ? 'soundOff' : 'soundOn')}</span>
          </Button>
          <DialogClose render={<Button variant="outline" size="icon" />}>
            <X aria-hidden />
            <span className="sr-only">{t('close')}</span>
          </DialogClose>
        </div>
      </div>
      {/* On touch screens the room under the board lets the finger go low enough for the pen to reach its bottom */}
      <div
        className="flex min-h-0 flex-1 cursor-crosshair touch-none flex-col select-none pointer-coarse:pb-15"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-card">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={t(`vehicles.${mode.id}.canvasLabel`)}
            data-state={hud.phase}
            data-score={hud.score}
            data-lives={hud.lives}
            className="absolute inset-0 size-full"
          />
          {/* Time left of the power-ups, beside the nose of the train; the frame loop moves it */}
          <div
            ref={timersRef}
            className="pointer-events-none absolute top-0 left-0 flex flex-col items-start gap-1"
          >
            {hud.slow > 0 && (
              <Badge variant="secondary" className="gap-1 tabular-nums">
                <Hourglass aria-hidden />
                <span aria-hidden>{hud.slow} s</span>
                <span className="sr-only">{t('slow', { seconds: hud.slow })}</span>
              </Badge>
            )}
            {hud.star > 0 && (
              <Badge variant="secondary" className="gap-1 tabular-nums">
                <Ticket aria-hidden />
                <span aria-hidden>{hud.star} s</span>
                <span className="sr-only">{t('invincible', { seconds: hud.star })}</span>
              </Badge>
            )}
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
          {(hud.phase === 'idle' || waiting) && (
            <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-lg font-medium text-muted-foreground">
              {waiting ? t('resume') : t(`vehicles.${mode.id}.hint`)}
            </p>
          )}
        </div>
      </div>
      <p className="absolute inset-0 z-10 hidden place-items-center bg-popover p-6 text-center text-lg font-medium [@media(orientation:landscape)_and_(pointer:coarse)_and_(max-height:500px)]:grid">
        {t('rotate')}
      </p>
      {/* Only the button closes it: the next round starts when the player says so */}
      <Dialog open={hud.phase === 'dead'}>
        <DialogContent showCloseButton={false} className="gap-4 p-6">
          <DialogHeader>
            <DialogTitle>{t('lifeLost')}</DialogTitle>
            <DialogDescription>
              {t('lifeLostBody', { reason: reason(hud.reason), lives: hud.lives })}
            </DialogDescription>
          </DialogHeader>
          <Button size="lg" onClick={nextLife}>
            {t('keepPlaying')}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={hud.phase === 'over'} onOpenChange={(open) => !open && restart()}>
        <DialogContent showCloseButton={false} className="gap-4 p-6">
          <DialogHeader>
            <DialogTitle>{t('gameOver')}</DialogTitle>
            <DialogDescription>
              {t('gameOverBody', { score: hud.score, reason: reason(hud.reason) })}
            </DialogDescription>
            {result && (
              <p className="font-medium">
                {t(result.isRecord ? 'newRecord' : 'best', { score: result.best })}
              </p>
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
