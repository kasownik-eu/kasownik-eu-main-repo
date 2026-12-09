# Easter egg game: TODO

Hidden page `/pl/gra`, `/en/game`. Code: `src/game/` (pure core, renderer, modes), `src/components/game/`.

## Done

- Full-screen game layer opened with a Play button; closing keeps the run; touch draws 60 px above the finger
- Draw a track with mouse or touch; one track, new strokes append to its end
- Board scrolls, train follows the track, stops at its end
- Coins add a wagon; speed grows evenly with coins, 177 → 324 px/s at 150 coins
- Lose when the nose touches the top (a missed coin costs nothing); wagons touching it are cut off
- Track crossings become a random tunnel or viaduct (visual only)
- Articulated tram, game over dialog, pause on tab switch

## Triggers

- [x] Konami code
- [x] 5 clicks on the tram platform in the footer (`bg-platform` div in `src/components/site/TramStrip.tsx`)
- [x] 404 page (its Play button opens the game in place)

Trigger listeners must not import game code, so other pages do not download it.

## Gameplay

- [x] Discuss the speed limit and the curve (`scrollMax`, `scrollFullAt`)
- [x] Obstacles 
  - [x] trees, buildings as single tile - touch = dead
  - [x] lake as multiple tiles - touch = bridge
  - [x] river as single tile, but go with multiple tiles in a row - touch = bridge
  - [x] mountains as multiple tiles (cross or square) - touch = tunnel
- [ ] Other modes (train, bus): own vehicle, road, coins (`GameMode` in `src/game/core/mode.ts`)
- [x] High score in `localStorage`
- [x] Good collectibles:
    - [x] Kasownik (validator) collectible - game decelerate for 10 seconds
    - [x] Tickets - immortality for 10 seconds (like getting star in Mario)
- [x] Bad collectibles:
  - [x] Green semaphore - 45% faster for 10 seconds, no info for user
  - [x] Red semaphore - immediate dead
- [x] Hearts - three lives per game, one more every 100 coins

## Playtest

On a real phone:

- [X] Pen offset (`PEN_OFFSET` in `GameCanvas.tsx`), room under the board, address bar and notch

All numbers are in `tuning` in `src/game/modes/tram.ts`.

- [X] Board speed (`scrollBase` 177, `scrollMax` 324, `scrollFullAt` 150)
- [X] Train speed (`followDelay` 0.15 s, `respawnRamp` 3 s, `trainMax` 1100, floor `trainRatio` 3, on bridges and tunnels `slowRatio` 1.6 rising to `slowRatioMax` 3 at 150 coins)
- [X] Coin frequency (`coinSpacing`, now 170); check for coins that cannot be reached
- [X] Semaphores (`signalSpacing` 1800, `redShare` 0.5, `signalReach` 16, `fastFactor` 1.45)
- [X] Time after the first touch before an undrawn tram hits the top (about 2 s)
- [X] Hard zigzags make tight bends: cap the curvature?
- [X] Power-ups (`powerUpSpacing` 4500, `powerUpDuration` 10 s, `slowFactor` 0.55, `slowRecovery` 2 s); a ticket does not save the front from the top edge
- [X] Obstacle frequency and size (`obstacleSpacing`, `obstacleSpacingMin`, `obstacleRamp`, `tile`, `hitRadius`; weights in `src/game/core/obstacles.ts`)

## Polish

- [x] Tunnel art (one look for crossings and mountains)
- [x] Animated waves on water (still with reduced motion)
- [x] 2.5D mountains (snowy ridge); rounded edges of water and mountains
- [ ] Particles
- [ ] Sound: see "Sound" below
- [x] Keep the page out of a sitemap, if one is added

## Sound

Web Audio, no library. Sounds are picked by the owner and attached one by one; each row is filled in when its file arrives (format, source/licence, file in `public/game/audio/`). One-shots can overlap; loops start with the power-up and stop when it ends (also on pause, game over and mute).

| # | Event | Kind | File | Status |
|---|-------|------|------|--------|
| 1 | Plus one life (heart, every 100 coins) | one-shot | `1+life.wav` (placeholder) | [x] wired |
| 2 | Coin collected | one-shot (short, played often: avoid fatigue, maybe vary pitch) | `coin.wav` (placeholder) | [x] wired |
| 3 | Kasownik collected | one-shot (no loop: requirement changed) | `kasownik.wav` (placeholder) | [x] wired |
| 4 | Ticket collected and working (immortality) | loop while the effect lasts (not restarted by a second ticket; stops on pause, death, game over) | `ticket.wav` (placeholder) | [x] wired |
| 5 | Green semaphore collected | one-shot | `green_semaphore.wav` (placeholder) | [x] wired |
| 6 | Red semaphore collected (the one that kills; a red one knocked down by a ticket is silent) | one-shot | `red_semaphore.wav` (placeholder) | [x] wired |
| 7 | Tram touches the top bar | one-shot (death cause, game over follows) | `top_bar_dead.wav` (placeholder) | [x] wired |
| 8 | Tram hits a tree or building | one-shot (death cause, game over follows; a life lost only plays this) | `obstacle_dead.wav` (placeholder) | [x] wired |
| 9 | Building a bridge (optional) | one-shot when it is built (the track is laid over water, a mountain or itself), not when the nose enters | `bridge.wav` (placeholder) | [x] wired |
| 10 | Building a tunnel (optional) | one-shot when it is built (the track is laid over water, a mountain or itself), not when the nose enters | `tunnel.wav` (placeholder) | [x] wired |
| 12 | Tram smashes a tree or building on a ticket | one-shot | `obstacle_ticket_mode.wav` (placeholder) | [x] wired |
| 11 | Game over (last life lost) | one-shot, after the cause sound | `game_over.wav` (placeholder) | [x] wired |

Decisions:

- Power-up loops never overlap: only the most recently collected power-up (kasownik or ticket) plays its loop; the other one is silent.
- Picking up the same power-up again (e.g. a second ticket while one is active) does not restart its loop; it runs on until the timer ends.
- Three death sounds: red semaphore (6), top bar (7) and game over (11). Each cause keeps its own sound; game over (11) is the end-of-run sound, played after the cause sound when the run ends (assumed: it follows, it does not replace). A tree or building hit (8) that only costs a life plays just 8.

Requirements:

- [x] A mute button (in the game header next to restart and close, `src/game/audio/mute.ts`), choice saved in `localStorage`, default on
- [x] Mute button label and aria text in `messages/{pl,en}.json`
- [ ] The `AudioContext` is created or resumed on the first user gesture (the Play button), browsers block it before
- [x] Audio code in `src/game/audio/sounds.ts` (`play`, `setMuted`, `unlock`); the pure core only pushes `GameEvent`s to `state.events`, the canvas drains them each frame. Event without a file is silent; loops (`startLoop`, `stopLoop`) come with the ticket sound, if it still loops
- [ ] Sounds are loaded only with the game chunk, not on other pages
- [ ] Pause on tab switch also pauses the loops
- [ ] Respect `prefers-reduced-motion`? (not required for sound, decide)

## Tooling

- [ ] E2E needs full Chromium locally: `npx playwright install chromium`
