---
title: "TX-34: Lower the food stalls so the hawker shows, and add parent/child and hawker variants"
type: conversation
ticket: TX-34
by: "agent:claude"
started: "2026-12-19T07:05:28Z"
ended: "2026-12-19T07:18:31Z"
tags: [conversation]
---
# TX-34: Lower the food stalls so the hawker shows, and add parent/child and hawker variants

The chat on [[TX-34]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Stalls lowered: counter 0.87 -> 0.50 m, goods at most about 0.22 m above it, canopy raised a little, same footprint, so the hawker's face and upper body show from the game camera (game_view*.png). New parent/child pairs: parent_child_b (father in deep red, daughter in pink with two buns, 3,718 tris) and parent_child_c (grandmother in orange with a grey bun, grandson in gold, 3,682 tris), hand in hand, at most 1.08 m wide. New hatless hawkers: hawker_b (woman with a bun, pink shirt, jade apron, 2,961 tris) and hawker_c (older uncle with grey hair and a red headband, gold shirt, navy apron, 2,910 tris). Shared code moved to parent_child.py and hawker.py; parent_child.glb and hawker.glb are byte-identical. Tested: every build script exits 0 and passes check_glb, the lead rebuilt all seven files identically, npm test 104/104, prettier clean. Sheets: tools/blender/out/parent_child_variants.png, hawker_variants.png.

### Acceptance criteria

- [x] stall_baozi.glb and stall_noodle.glb are lower, and from the game's chase camera the hawker's head and upper body show above the counter and its goods
- [x] parent_child_b.glb and parent_child_c.glb exist, each at most 5,000 triangles, with the same two skeletons and idle clip as parent_child.glb, standing hand in hand, at most 1.2 m wide
- [x] Shirts follow the colour rule (red, deep red, orange, yellow or pink)
- [x] All build scripts exit 0, pass the contract check, and no other model changes
- [x] hawker_b.glb and hawker_c.glb exist: colour variants of hawker.glb without a hat, each at most 3,000 triangles, with the same skeleton and stir clip
