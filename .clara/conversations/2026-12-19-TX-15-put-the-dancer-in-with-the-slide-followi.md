---
title: "TX-15: Put the dancer in, with the slide following the game's own timing"
type: conversation
ticket: TX-15
by: "agent:claude"
started: "2026-12-19T07:54:17Z"
ended: "2026-12-19T08:24:12Z"
tags: [conversation]
---
# TX-15: Put the dancer in, with the slide following the game's own timing

The chat on [[TX-15]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The dancer is drawn with dancer.glb (new src/render/dancer.ts, pool of 7 from a measured peak of 5), the purple box is gone. Every pose is a pure function of the sim's phase and phaseT: idle (per-id offset) before the trigger; shout starts on the frame the sim enters shout, with the bubble; slide_L/R maps clip time to phaseT / SLIDE_S so it starts and ends with the move; then recover_L/R, then idle. A move to screen right uses slide_L (the dancer faces the runner), checked on screen. No blending, no per-frame allocation. Tested: npm test 115/115, npm run build passes; screenshots of idle, shout and mid-slide in both directions. Skipped: the after-slide screenshot (user stopped the long screenshot run; covered by tests). Known: a small pop from idle into shout.

### Acceptance criteria

- [x] The shout clip and speech bubble start with the sim's shout phase
- [x] The slide clip plays while the sim moves the dancer between lanes and ends as the move ends
- [x] The placeholder purple box is gone
- [x] npm test and npm run build pass
