'use client'

import dynamic from 'next/dynamic'

// The game (canvas, spline library) is a separate chunk that only this page loads; no server render, it is all
// browser APIs
const GameCanvas = dynamic(() => import('./GameCanvas'), {
  ssr: false,
  loading: () => <div className="h-[70dvh] min-h-80 w-full rounded-lg border bg-card" />,
})

export function GameLoader() {
  return <GameCanvas />
}
