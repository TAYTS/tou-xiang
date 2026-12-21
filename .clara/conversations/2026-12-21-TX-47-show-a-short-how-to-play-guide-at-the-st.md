---
title: "TX-47: Show a short how-to-play guide at the start of the first run"
type: conversation
ticket: TX-47
by: "agent:claude"
started: "2026-12-21T05:17:12Z"
ended: "2026-12-21T05:22:16Z"
tags: [conversation]
---
# TX-47: Show a short how-to-play guide at the start of the first run

The chat on [[TX-47]] by [[agents/claude|claude]], part of [[TX-7]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

On the first run of a visit, a guide floats over the street for 2 s then fades in 0.3 s: on phones a finger slides twice between ← and → with 左右滑动躲开 / Swipe left or right to dodge; on computers two ← → keycaps with 按 ← → 键躲开 / Press ← → to dodge. It never blocks input (pointer-events none), shows once per visit (sessionStorage, also safe when storage fails), not on Retry, reload or the dev ?end jump, and hides the moving finger under reduced motion. Tested: 335 tests, npm run build, npm run test:browser 8/8, screenshots at 360x640, 390x844 and 1280x800.

### Acceptance criteria

- [x] On the first run of a visit, a guide with a finger swiping between ← and → and the line 左右滑动躲开 / Swipe left or right to dodge shows over the street for about 2 s, then fades
- [x] It does not show on later runs in the same visit (sessionStorage), and a reload in the same visit does not bring it back
- [x] It does not block or change input or the run: swiping during it steers as usual, and the sim is untouched
- [x] It sits clear of the HUD, the mute button and the runner at 360x640 and 390x844, and respects reduced motion
- [x] npm test, npm run build and npm run test:browser pass
