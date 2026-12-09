import type { GameEvent } from '@/game/core/state'

// One file per event; an event without a file is silent. The files are placeholders for now: replace a file, keep its name
const FILES: Record<GameEvent, string> = {
  life: '1+life.wav',
  coin: 'coin.wav',
  validator: 'kasownik.wav',
  ticket: 'ticket.wav',
  green: 'green_semaphore.wav',
  red: 'red_semaphore.wav',
  top: 'top_bar_dead.wav',
  crash: 'obstacle_dead.wav',
  over: 'game_over.wav',
  bridge: 'bridge.wav',
  tunnel: 'tunnel.wav',
  smash: 'obstacle_ticket_mode.wav',
}
const DIR = '/game/audio/'

export type Audio = {
  play: (event: GameEvent) => void
  // A sound that repeats while `on`; asking again for one that already runs does nothing
  loop: (event: GameEvent, on: boolean) => void
  setMuted: (muted: boolean) => void
  // Browsers keep audio locked until a gesture: call from pointer handlers
  unlock: () => void
  close: () => void
}

// Web Audio, no library. Everything fails quietly: a browser that cannot decode a file or has no audio plays the game
// without it
export const createAudio = (muted: boolean): Audio => {
  const Ctx = typeof window === 'undefined' ? undefined : window.AudioContext
  if (!Ctx) return { play() {}, loop() {}, setMuted() {}, unlock() {}, close() {} }
  const ctx = new Ctx()
  const master = ctx.createGain()
  master.gain.value = muted ? 0 : 1
  master.connect(ctx.destination)
  const buffers = new Map<GameEvent, AudioBuffer>()
  const loops = new Map<GameEvent, AudioBufferSourceNode>()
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
    loop(event, on) {
      const running = loops.get(event)
      if (!on) {
        running?.stop()
        loops.delete(event)
        return
      }
      const buffer = buffers.get(event)
      if (running || !buffer || closed) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(master)
      source.start()
      loops.set(event, source)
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
