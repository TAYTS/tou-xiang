---
title: "TX-16: Put the lion pair in, swaying on each drum beat"
type: conversation
ticket: TX-16
by: "agent:claude"
started: "2026-12-19T08:30:39Z"
ended: "2026-12-19T08:37:25Z"
tags: [conversation]
---
# TX-16: Put the lion pair in, swaying on each drum beat

The chat on [[TX-16]] by [[agents/claude|claude]], part of [[TX-2]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The lion pair is drawn with lion_pair.glb (new src/render/lions.ts, fixed pool of 4, at most 2 in view over 150 routes); the red and gold boxes are gone. The pair faces the runner and its middle eases to the middle of the lanes the sim covers, arriving well inside a 0.6 s beat. Each lion_step event plays the matching step clip from its start (screen right = step_L, checked from the clip data), shake plays head_shake, idle otherwise with a per-id offset. The dust puff still fires on each step. Tested: npm test 122/122 (7 new lion tests: drawn lanes match the sim after each step and at lock, clip restarts, pool never grows), npm run build passes; screenshots of swaying, mid-step with dust, and locked. Skipped: the optional blink layer.

### Acceptance criteria

- [x] The lanes the lions cover on screen always match the sim's covered lanes
- [x] A step plays on each lion_step event, with a dust puff
- [x] The placeholder box is gone
- [x] npm test and npm run build pass
