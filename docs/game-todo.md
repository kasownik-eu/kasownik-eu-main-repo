# Easter egg game: TODO

Hidden page `/pl/gra`, `/en/game`. Code: `src/game/` (pure core, renderer, modes), `src/components/game/`.

## Done

- Draw a track with mouse or touch; one track, new strokes append to its end
- Board scrolls, train follows the track, stops at its end
- Coins add a wagon; speed grows evenly with coins, 177 → 324 px/s at 150 coins
- Lose when the nose or a coin touches the top; wagons touching it are cut off
- Track crossings become a random tunnel or viaduct (visual only)
- Articulated tram, game over dialog, pause on tab switch

## Triggers

- [ ] Konami code
- [ ] 5 clicks on the tram platform in the footer (`bg-platform` div in `src/components/site/TramStrip.tsx`)
- [ ] 404 page (needs the experimental `global-not-found.tsx`, because there are two root layouts)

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
- [ ] Good collectibles:
    - [ ] Kasownik (validator) collectible - game decelerate for 10 seconds
    - [ ] Tickets - immortality for 10 seconds
- [ ] Bad collectibles:
  - [ ] Green semaphore - vehicle accelerates
  - [ ] Red semaphore - dead
- [x] Hearts - three lives per game, one more every 50 coins

## Playtest

All numbers are in `tuning` in `src/game/modes/tram.ts`.

- [ ] Board speed (`scrollBase` 177, `scrollMax` 324, `scrollFullAt` 150)
- [ ] Train speed (`followDelay` 0.15 s, `respawnRamp` 3 s, `trainMax` 1100, floor `trainRatio` 3, on bridges and tunnels `slowRatio` 1.6 rising to `slowRatioMax` 3 at 150 coins)
- [ ] Coin frequency (`coinSpacing`, now 170); check for coins that cannot be reached
- [ ] Time after the first touch before an undrawn tram hits the top (about 2 s)
- [ ] Hard zigzags make tight bends: cap the curvature?
- [ ] Obstacle frequency and size (`obstacleSpacing`, `obstacleSpacingMin`, `obstacleRamp`, `tile`, `hitRadius`; weights in `src/game/core/obstacles.ts`)

## Polish

- [x] Tunnel art (one look for crossings and mountains)
- [x] Animated waves on water (still with reduced motion)
- [x] 2.5D mountains (snowy ridge); rounded edges of water and mountains
- [ ] Sound (Web Audio) and particles
- [ ] Keep the page out of a sitemap, if one is added

## Tooling

- [ ] E2E needs full Chromium locally: `npx playwright install chromium`
