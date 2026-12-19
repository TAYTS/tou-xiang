---
title: "TX-14: Replace the placeholder obstacle boxes with the street characters"
type: conversation
ticket: TX-14
by: "agent:claude"
started: "2026-12-19T04:15:16Z"
ended: "2026-12-19T04:24:35Z"
tags: [conversation]
---
# TX-14: Replace the placeholder obstacle boxes with the street characters

The chat on [[TX-14]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Children (a/b), parent with child and the baozi/noodle stalls with a stirring hawker now use the real models instead of boxes (new src/render/crowd.ts; assets.ts loads the six .glb files). Fixed pools per model built before the run (child_a 9, child_b 4, parent_child 9, each stall 7, from measured peaks over 3,000 routes plus 2), SkeletonUtils clones sharing geometry and the palette material; only visible mixers update; no per-frame allocation. Each instance starts its idle clip at a stable offset from its obstacle id. Tested: npm test 104/104 (8 new crowd tests), npm run build passes; screenshots from real headless-Chrome runs show each kind in the right lane, facing the runner. Known: the hawker is mostly hidden behind the cart from the chase camera (only the hat shows).

### Acceptance criteria

- [x] No placeholder boxes remain for children, parent with child or stalls
- [x] Characters play their idle clip, each starting at a different point so they don't move in step
- [x] No per-frame allocations added in the game loop
- [x] npm test and npm run build pass
- [x] Screenshots from a run show each kind
