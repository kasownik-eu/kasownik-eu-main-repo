# Easter egg game: TODO

Hidden page `/pl/gra`, `/en/game`. Code: `src/game/` (pure core, renderer, modes), `src/components/game/`.

## Done

- Draw a track with mouse or touch; one track, new strokes append to its end
- Board scrolls, train follows the track, stops at its end
- Coins add a wagon; speed-up starts with the 6th coin (logarithmic, capped)
- Lose when the nose or a coin touches the top; wagons touching it are cut off
- Track crossings become a random tunnel or viaduct (visual only)
- Articulated tram, game over dialog, pause on tab switch

## Triggers

- [ ] Konami code
- [ ] 5 clicks on the tram platform in the footer (`bg-platform` div in `src/components/site/TramStrip.tsx`)
- [ ] 404 page (needs the experimental `global-not-found.tsx`, because there are two root layouts)

Trigger listeners must not import game code, so other pages do not download it.

## Gameplay

- [ ] Discuss the speed limit and the curve (`scrollMax`, `scrollGain`)
- [ ] Kasownik (validator) collectible
- [ ] Tickets: count only after validation
- [ ] Fare inspector (kanar) hazard
- [ ] Other modes (train, bus): own vehicle, road, coins (`GameMode` in `src/game/core/mode.ts`)
- [ ] High score in `localStorage`

## Playtest

All numbers are in `tuning` in `src/game/modes/tram.ts`.

- [ ] Train speed (`trainRatio`, now 3)
- [ ] Coin frequency (`coinSpacing`, now 170); check for coins that cannot be reached
- [ ] Time after the first touch before an undrawn tram hits the top (about 2 s)
- [ ] Hard zigzags make tight bends: cap the curvature?

## Polish

- [ ] Tunnel art (rough; the viaduct reads fine)
- [ ] Sound (Web Audio) and particles
- [ ] Keep the page out of a sitemap, if one is added

## Tooling

- [ ] E2E needs full Chromium locally: `npx playwright install chromium`
