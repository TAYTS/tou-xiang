---
title: "TX-35: Draw the parent/child and hawker variants, and some children as adults from the crowd models"
type: conversation
ticket: TX-35
by: "agent:claude"
started: "2026-12-19T07:41:23Z"
ended: "2026-12-19T07:47:26Z"
tags: [conversation]
---
# TX-35: Draw the parent/child and hawker variants, and some children as adults from the crowd models

The chat on [[TX-35]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Each child, parent/child and stall obstacle now gets a look from a stable hash of its id: about half the children (52% over 3,000 routes, ADULT_SHARE = 0.5 in config.ts) are drawn as one of the three adults (crowd_a/b/c), each pair as parent_child, _b or _c, and each stall's hawker as hawker, _b or _c, with either cart. The sim, chunks and golden tests are unchanged. Pools re-measured per look (peak in the 70 m draw window plus 2; 78 clones in total), still fixed and allocation-free; idle clips keep per-id offsets. Tested: npm test 107/107 (new tests: all 11 looks appear in a route, adult share within ±0.08 of 0.5, pools never grow, nothing dropped), npm run build passes; screenshots from a real headless run show the new pairs, the adults and the hatless hawkers. Known: neighbouring pairs share a look about 25% of the time (33% by chance).

### Acceptance criteria

- [x] Each parent_child obstacle is drawn as one of the three pairs, chosen from its id, all three appear in a run
- [x] Some child obstacles are drawn as one of the three crowd adults, chosen from the obstacle id; the sim and the chunks are unchanged
- [x] Pools stay fixed with no per-frame allocations, and idle clips start at different points
- [x] npm test and npm run build pass
- [x] Screenshots from a run show the new pairs and the adults
- [x] Each stall's hawker is one of the three hawkers, chosen from the obstacle id, all three appear in a run
