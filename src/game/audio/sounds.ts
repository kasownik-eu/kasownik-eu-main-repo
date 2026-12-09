import type { GameEvent } from '@/game/core/state'

// One file per event; an event without a file is silent (files arrive one by one, see docs/game-todo.md)
const FILES: Partial<Record<GameEvent, string>> = {
  life: '1+life.ogg',
  coin: 'coin.ogg',
  validator: 'kasownik.ogg',
  red: 'red_semaphore.ogg',
}
const DIR = '/game/audio/'

export type Audio = {
  play: (event: GameEvent) => void
  setMuted: (muted: boolean) => void
  // Browsers keep audio locked until a gesture: call from pointer handlers
  unlock: () => void
  close: () => void
}

// Web Audio, no library. Everything fails quietly: a browser that cannot decode a file or has no audio plays the game
// without it
export const createAudio = (muted: boolean): Audio => {
  const Ctx = typeof window === 'undefined' ? undefined : window.AudioContext
  if (!Ctx) return { play() {}, setMuted() {}, unlock() {}, close() {} }
  const ctx = new Ctx()
  const master = ctx.createGain()
  master.gain.value = muted ? 0 : 1
  master.connect(ctx.destination)
  const buffers = new Map<GameEvent, AudioBuffer>()
  let closed = false

  for (const [event, file] of Object.entries(FILES) as [GameEvent, string][]) {
    fetch(DIR + file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(event, buffer))
      .catch(() => {})
  }

  return {
    play(event) {
      const buffer = buffers.get(event)
      if (!buffer || closed || master.gain.value === 0) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(master)
      source.start()
    },
    setMuted(value) {
      master.gain.value = value ? 0 : 1
    },
    unlock() {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    },
    close() {
      closed = true
      void ctx.close().catch(() => {})
    },
  }
}
