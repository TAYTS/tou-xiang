---
title: "TX-17: Replace the grey street with the street kit"
type: conversation
ticket: TX-17
by: "agent:claude"
started: "2026-12-19T08:39:34Z"
ended: "2026-12-19T09:09:08Z"
tags: [conversation]
---
# TX-17: Replace the grey street with the street kit

The chat on [[TX-17]] by [[agents/claude|claude]], part of [[TX-3]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The grey street is replaced by the street kit: textured road, the four shophouses on both sides (far side turned 180°, never mirrored), red lanterns and 元宝 clusters on about half the hooks (user request), sagging lantern strings across the street (lowest point 3.9 m over the lanes), and a kopitiam table with three stools every 40-60 m on the walkway. Everything is instanced and placed from the piece number with a stable hash; a sliding window rewrites instance matrices, nothing is allocated while running. New dev-only ?debug overlay shows fps, draw calls and triangles. Tested: npm test 132/132 (street tests: no allocation on recycle, no negative scale, lanterns on hooks, corners outside lanes, string height), npm run build passes. Measured worst on headless runs: 147.4k triangles and 81 draw calls in the busy food section (limits 150k / 100). Not measured: the lion and temple stretch (the test bot fell before it), and 60 fps on a phone; both need a check on a real run. Headroom lever if needed: turn off character shadows.

### Acceptance criteria

- [x] The street is built from the kit, with about 6 pieces alive at once and reused
- [x] Lanterns are drawn with instancing
- [ ] There are at most 100 draw calls and 150,000 triangles on screen, measured with the debug overlay
- [ ] Still about 60 fps on the person's phone
- [x] npm test and npm run build pass
