---
title: "TX-40: Add a dev-only URL flag that jumps straight to the ending"
type: conversation
ticket: TX-40
by: "agent:claude"
started: "2026-12-19T13:54:35Z"
ended: "2026-12-19T13:59:23Z"
tags: [conversation]
---
# TX-40: Add a dev-only URL flag that jumps straight to the ending

The chat on [[TX-40]] by [[agents/claude|claude]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

In npm run dev, ?end (or ?end=3/2/1) jumps to about 60 m before the temple with that many sticks; ?end=0 ends in a fall. New src/devEnding.ts builds the run through the sim's public createSim and plays it ahead with the existing test bot (crashing to lose exactly 3-N sticks, up to 50 seeds), then the normal loop takes over with the bot steering, so the arrival, ending camera, 签筒 and result card play as usual. No sim state written, no contract change; everything in game.ts is behind import.meta.env.DEV and none of it is in dist (grep). Tested: 6 new tests, 203 total, build OK; headless Chrome reached the result card for all four flags (temple in about 4 s, result in 13-16 s with the ending animation; fall in 3 s), screenshots in scratchpad/tx40.

### Acceptance criteria

- [x] In npm run dev, opening the game with ?end and tapping start reaches the temple within a few seconds and plays the normal ending, 签筒 and result card
- [x] ?end=3, ?end=2, ?end=1 give that many sticks at arrival and the matching fortune tier; ?end=0 gives the fell card
- [x] The production build contains none of it (checked by searching dist)
- [x] npm test and npm run build pass
