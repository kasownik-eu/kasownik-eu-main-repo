'use client'

import React, { useEffect, useRef } from 'react'

import { Tram } from './TramStrip'

// 404 illustration: the tram rolls in from the left and stops at the buffer stop at the end of the track.
// Server render and no-JS / reduced motion: the tram already stands at the buffer.
export function BufferStopTrack() {
  const ref = useRef<HTMLDivElement>(null)

  // Phase lives in a data attribute so the server render (tram parked) needs no state
  useEffect(() => {
    const track = ref.current
    if (!track || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let inner = 0
    track.dataset.phase = 'start'
    // Two frames so the start position is painted before the transition begins
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        track.dataset.phase = 'go'
      })
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="group/track relative mb-10 h-[44px] overflow-hidden select-none md:h-[66px] print:hidden"
    >
      {/* rails and sleepers */}
      <div className="absolute top-0 right-[22px] left-0 h-[20px] md:right-[60px] md:h-[42px]">
        <div className="absolute inset-x-0 top-[4px] h-[3px] bg-primary md:top-[9px] md:h-[5px]" />
        <div className="absolute inset-x-0 top-[13px] h-[3px] bg-primary md:top-[28px] md:h-[5px]" />
        <div className="absolute inset-0 -z-10 bg-[repeating-linear-gradient(90deg,var(--rail)_0_5px,transparent_5px_18px)] md:bg-[repeating-linear-gradient(90deg,var(--rail)_0_10px,transparent_10px_36px)]" />
      </div>
      {/* buffer stop */}
      <div className="absolute top-[-4px] right-[4px] box-border h-[28px] w-[22px] rounded-[4px] border-[3px] border-primary-foreground bg-[repeating-linear-gradient(-45deg,var(--primary)_0_10px,var(--primary-foreground)_10px_20px)] md:right-[24px] md:h-[50px] md:w-[40px]" />
      {/* the tram: right-anchored at the buffer, slid off to the left until it starts rolling */}
      <div className="absolute top-0 right-[32px] group-data-[phase=go]/track:transition-transform group-data-[phase=go]/track:duration-[3s] group-data-[phase=go]/track:ease-[cubic-bezier(0.2,0.7,0.3,1)] group-data-[phase=start]/track:-translate-x-[100vw] md:right-[70px]">
        <Tram className="h-auto w-[157px] md:w-[336px]" />
      </div>
    </div>
  )
}
