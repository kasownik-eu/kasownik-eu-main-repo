'use client'

import React, { useEffect, useRef, useState } from 'react'

import { toast } from 'sonner'
import { useTranslations } from 'next-intl'

import { Toaster } from '@/components/ui/sonner'
import { useRouter } from '@/i18n/navigation'
import { svgDataUri, coinSvg, ticketSvg } from '@/lib/pickupSvgs'
import { clickStreak } from '@/lib/triggers'

// Tram track along the top of the black footer, with a stop platform; the tram rolls in to the platform
// once the track is fully in view.
// The tram can be dragged along the track; it wraps around at the screen edges and, after 5 s of
// inactivity, rolls back to the platform front first (always driving forward, wrapping around the edge if needed).
// Without JS or with reduced motion it simply stands still (reduced motion: it jumps back, no animation).
const HOME_RATIO = 0.62
const IDLE_MS = 4500
// Momentum: release speed (px/ms) decays exponentially with this time constant, so the coasting distance
// is speed × FRICTION_MS and grows with how hard the tram was thrown.
const FRICTION_MS = 450
const MAX_SPEED = 4
const MIN_SPEED = 0.02
const SAMPLE_MS = 100
const STREAK_COUNT = 5
// Longest pause between two clicks that still counts as one streak
const STREAK_GAP_MS = 2000
const PLATFORM_TOAST = 'platform-clicks'
const PLATFORM_CLICKED = 'platform-clicked'

export function Tram({
  className,
  style,
  main,
}: {
  className?: string
  style?: React.CSSProperties
  main?: boolean
}) {
  return (
    <svg
      viewBox="0 0 112 14"
      width="112"
      height="14"
      data-tram={main ? 'main' : 'clone'}
      style={style}
      className={className}
    >
      <g className="fill-rail">
        <rect x="32" y="3" width="7" height="8" />
        <rect x="69" y="3" width="7" height="8" />
      </g>
      <g className="fill-highlight">
        <rect x="0" y="1" width="34" height="12" rx="3" />
        <rect x="37" y="1" width="34" height="12" rx="3" />
        <path d="M77 1h25a8 6 0 0 1 8 6 8 6 0 0 1-8 6H77a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" />
      </g>
      <g className="fill-primary">
        <rect x="7" y="4" width="20" height="6" rx="1.5" />
        <rect x="44" y="4" width="20" height="6" rx="1.5" />
        <rect x="80" y="4" width="16" height="6" rx="1.5" />
      </g>
      <path
        d="M50 3.5v7M58 3.5v7M50 7h8"
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="stroke-chrome"
      />
      <path d="M101 3.5a5 4 0 0 1 0 7z" className="fill-chrome" />
    </svg>
  )
}
export function TramStrip() {
  const ref = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const t = useTranslations('SiteFooter')
  const [streak] = useState(() => clickStreak(STREAK_COUNT, STREAK_GAP_MS))
  const x = useRef<number | null>(null) // px from the left edge; null = parked at the platform

  useEffect(() => {
    // The glint hint stops for good after the first click on the platform (data attribute: no state, no hydration mismatch)
    if (localStorage.getItem(PLATFORM_CLICKED) && ref.current) ref.current.dataset.hinted = 'true'
  }, [])

  useEffect(() => {
    const track = ref.current
    if (!track) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const width = () => track.clientWidth
    const setX = (value: number) => {
      x.current = value
      track.style.setProperty('--tram-x', `${value}px`)
      track.style.setProperty('--tram-w', `${width()}px`)
    }
    const wrap = (value: number) => ((value % width()) + width()) % width()

    let idle = 0
    let grab = 0
    let dragging = false
    let coast = 0
    let samples: { t: number; x: number }[] = []
    const stopCoast = () => cancelAnimationFrame(coast)
    const startCoast = (speed: number) => {
      let last = performance.now()
      let v = speed
      const step = (now: number) => {
        const dt = Math.min(now - last, 50)
        last = now
        setX(wrap((x.current ?? 0) + v * dt))
        v *= Math.exp(-dt / FRICTION_MS)
        if (Math.abs(v) < MIN_SPEED) return armIdle()
        coast = requestAnimationFrame(step)
      }
      coast = requestAnimationFrame(step)
    }
    const goHome = () => {
      if (dragging || x.current === null) return
      const home = width() * HOME_RATIO
      const delta = wrap(home - x.current)
      if (reduced) {
        track.dataset.phase = 'drag'
        x.current = null
        track.style.removeProperty('--tram-x')
        track.dataset.moved = 'false'
        return
      }
      track.dataset.phase = 'home'
      setX(x.current + delta)
    }
    const armIdle = () => {
      window.clearTimeout(idle)
      idle = window.setTimeout(goHome, IDLE_MS)
    }
    const onTransitionEnd = (event: TransitionEvent) => {
      if (track.dataset.phase !== 'home' || event.propertyName !== 'left') return
      // Arrived: drop the override so the tram is parked by the stylesheet again (also after resizes)
      track.dataset.phase = 'drag'
      track.dataset.moved = 'false'
      track.style.removeProperty('--tram-x')
      x.current = null
    }
    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest('[data-tram]')) return
      const current =
        x.current ??
        track.querySelector('[data-tram="main"]')!.getBoundingClientRect().left -
          track.getBoundingClientRect().left
      dragging = true
      grab = event.clientX - current
      track.dataset.phase = 'drag'
      track.dataset.moved = 'true'
      setX(current)
      track.setPointerCapture(event.pointerId)
      window.clearTimeout(idle)
      event.preventDefault()
    }
    const onMove = (event: PointerEvent) => {
      if (!dragging) return
      // Unwrapped position keeps the velocity right across the screen edge
      const next = event.clientX - grab
      const now = performance.now()
      samples = [...samples.filter((sample) => now - sample.t < SAMPLE_MS), { t: now, x: next }]
      setX(wrap(next))
    }
    const onUp = () => {
      if (!dragging) return
      dragging = false
      const first = samples[0]
      const lastSample = samples[samples.length - 1]
      const age = lastSample ? performance.now() - lastSample.t : Infinity
      const elapsed = first && lastSample ? lastSample.t - first.t : 0
      // Held still before letting go (stale samples) = no throw
      const speed = elapsed > 0 && age < 60 ? (lastSample.x - first.x) / elapsed : 0
      const capped = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, speed))
      if (reduced || Math.abs(capped) < MIN_SPEED * 5) armIdle()
      else startCoast(capped)
    }
    track.addEventListener('pointerdown', onDown)
    track.addEventListener('pointermove', onMove)
    track.addEventListener('pointerup', onUp)
    track.addEventListener('pointercancel', onUp)
    track.addEventListener('transitionend', onTransitionEnd)
    const cleanupDrag = () => {
      window.clearTimeout(idle)
      stopCoast()
      track.removeEventListener('pointerdown', onDown)
      track.removeEventListener('pointermove', onMove)
      track.removeEventListener('pointerup', onUp)
      track.removeEventListener('pointercancel', onUp)
      track.removeEventListener('transitionend', onTransitionEnd)
    }
    if (reduced || typeof IntersectionObserver === 'undefined') return cleanupDrag

    // Phase lives in a data attribute so the server render (tram parked) needs no state
    track.dataset.phase = 'start'
    let frame = 0
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        // Two frames so the start position is painted before the transition begins
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            track.dataset.phase = 'go'
          })
        })
      },
      { threshold: 1 },
    )
    observer.observe(track)

    return () => {
      cleanupDrag()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="group/track relative mb-6 h-8 touch-pan-y overflow-hidden select-none print:hidden"
    >
      {/* sleepers */}
      <div className="absolute inset-x-0 top-0 h-3.5 bg-[repeating-linear-gradient(90deg,var(--rail)_0_4px,transparent_4px_16px)]" />
      {/* rails */}
      <div className="absolute inset-x-0 top-[3px] h-0.5 bg-primary" />
      <div className="absolute inset-x-0 top-[9px] h-0.5 bg-primary" />
      {/* platform under the stopped tram; 5 quick clicks open the hidden game (the pseudo-element makes it
          easier to hit with a finger) */}
      <div
        data-platform
        onClick={(event) => {
          localStorage.setItem(PLATFORM_CLICKED, '1')
          if (ref.current) ref.current.dataset.hinted = 'true'
          if (streak(event.timeStamp)) {
            toast.dismiss(PLATFORM_TOAST)
            router.push('/game')
          } else if (streak.left() < STREAK_COUNT - 1) {
            // Not on the first click, so a stray one reveals nothing
            toast(t('clicksLeft', { count: streak.left() }), {
              id: PLATFORM_TOAST,
              duration: STREAK_GAP_MS,
              position: 'bottom-center',
            })
          }
        }}
        className="group/platform absolute top-4 left-[calc(62%-16px)] flex h-4 w-36 cursor-pointer items-center gap-1 border-t-2 border-primary bg-platform pl-4 transition-[filter] hover:brightness-125 before:absolute before:inset-x-0 before:-top-4 before:bottom-0"
      >
        {/* a ticket and a coin lying on the platform, with a glint now and then until the first click */}
        {[
          { src: ticketSvg, delay: '' },
          { src: coinSvg, delay: '[animation-delay:400ms]' },
        ].map(({ src, delay }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={delay}
            src={svgDataUri(src)}
            alt=""
            draggable={false}
            className={`size-3.5 transition-transform group-hover/platform:-translate-y-px motion-safe:animate-pickup-glint group-data-[hinted=true]/track:animate-none ${delay}`}
          />
        ))}
      </div>
      <Toaster />
      <Tram
        main
        style={{ left: 'var(--tram-x, 62%)' }}
        className="absolute top-0 cursor-grab group-data-[phase=drag]/track:cursor-grabbing group-data-[phase=go]/track:transition-[left] group-data-[phase=go]/track:duration-[4s] group-data-[phase=go]/track:ease-[cubic-bezier(0.2,0.7,0.3,1)] group-data-[phase=home]/track:transition-[left] group-data-[phase=home]/track:duration-[2s] group-data-[phase=home]/track:ease-in-out group-data-[phase=start]/track:-left-[120px]!"
      />
      {/* wrap-around copies, only shown once the tram has been moved */}
      <Tram
        style={{ left: 'calc(var(--tram-x, 62%) - var(--tram-w, 100%))' }}
        className="absolute top-0 hidden cursor-grab group-data-[moved=true]/track:block group-data-[phase=home]/track:transition-[left] group-data-[phase=home]/track:duration-[2s] group-data-[phase=home]/track:ease-in-out"
      />
      <Tram
        style={{ left: 'calc(var(--tram-x, 62%) + var(--tram-w, 100%))' }}
        className="absolute top-0 hidden cursor-grab group-data-[moved=true]/track:block group-data-[phase=home]/track:transition-[left] group-data-[phase=home]/track:duration-[2s] group-data-[phase=home]/track:ease-in-out"
      />
    </div>
  )
}
