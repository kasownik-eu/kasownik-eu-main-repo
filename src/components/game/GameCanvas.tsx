'use client'

import { useTranslations } from 'next-intl'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { buildPath, type Point } from '@/game/core/path'
import type { GameMode } from '@/game/core/mode'
import { tramMode } from '@/game/modes/tram'
import { drawScene, type Scene } from '@/game/render/draw'
import { rasterize, type Sprite } from '@/game/render/sprites'

// Phase 1: draw a stroke with mouse, finger or pen; it becomes a smoothed track and the vehicle stands at its start.
export default function GameCanvas({ mode = tramMode }: { mode?: GameMode }) {
  const t = useTranslations('Game')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Scene>({ draft: [], path: null, vehicleAt: 0 })
  const sprite = useRef<Sprite | null>(null)
  const frame = useRef(0)
  const [hasTrack, setHasTrack] = useState(false)
  const [started, setStarted] = useState(false)

  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      const dpr = window.devicePixelRatio || 1
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawScene(ctx, canvas.width / dpr, canvas.height / dpr, scene.current, mode, sprite.current)
    })
  }, [mode])

  useEffect(() => {
    const canvas = canvasRef.current!
    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const { width, height } = canvas.getBoundingClientRect()
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      rasterize(mode.vehicle, dpr).then((s) => {
        sprite.current = s
        redraw()
      })
      redraw()
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
    }
  }, [mode, redraw])

  const local = (event: React.PointerEvent): Point => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const onDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    scene.current = { draft: [local(event)], path: null, vehicleAt: 0 }
    setHasTrack(false)
    setStarted(true)
    redraw()
  }
  const onMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const draft = scene.current.draft
    if (!draft.length) return
    // Coalesced events keep fast strokes smooth on touch screens
    const events = event.nativeEvent.getCoalescedEvents?.() ?? []
    const rect = canvasRef.current!.getBoundingClientRect()
    const moves = events.length ? events : [event.nativeEvent]
    for (const e of moves) draft.push({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    redraw()
  }
  const onUp = () => {
    const path = buildPath(scene.current.draft)
    scene.current = { draft: [], path, vehicleAt: path ? Math.min(path.length, mode.vehicle.width / 2) : 0 }
    setHasTrack(path !== null)
    redraw()
  }
  const onCancel = () => {
    scene.current = { draft: [], path: null, vehicleAt: 0 }
    setHasTrack(false)
    redraw()
  }
  const clear = () => {
    onCancel()
    setStarted(false)
  }

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t('canvasLabel')}
        data-has-track={hasTrack}
        className="h-[70dvh] min-h-80 w-full cursor-crosshair touch-none rounded-lg border bg-card select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      />
      {!started && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-lg font-medium text-muted-foreground">
          {t('hint')}
        </p>
      )}
      <Button variant="outline" className="absolute top-3 right-3" onClick={clear}>
        {t('clear')}
      </Button>
    </div>
  )
}
