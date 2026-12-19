---
title: "TX-18: Put the temple and censer into the ending"
type: conversation
ticket: TX-18
by: "agent:claude"
started: "2026-12-19T09:25:17Z"
ended: "2026-12-19T09:32:19Z"
tags: [conversation]
---
# TX-18: Put the temple and censer into the ending

The chat on [[TX-18]] by [[agents/claude|claude]], part of [[TX-3]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The placeholder temple is replaced by temple_gate.glb and censer.glb (censer at CENSER_Z, sand top at SAND_Y); the temple lanterns glow like the street ones (shared glow.ts). Fixed a clipping bug: the ending camera used to move sideways while still inside the gate; it now goes straight through the 3.7 m opening and moves aside only once past the gate (a test keeps camera and runner 0.35 m inside the opening from every lane). Sticks plant in the sand within 0.17 m of the centre; incense smoke rises from the stick tips. The street ends exactly at the forecourt with no overlap. Tested: npm test 141/141, npm run build passes; a real run went title -> run -> ending -> result -> retry; ending budget about 45 draw calls and 50.6k triangles. Screenshots: approach, through the gate, sticks in the censer, retry.

### Acceptance criteria

- [x] The ending walks through the gate to the censer with no clipping
- [x] The placed sticks stand in the censer
- [x] Title -> run -> ending -> result -> retry works with the real art
- [x] npm test and npm run build pass
