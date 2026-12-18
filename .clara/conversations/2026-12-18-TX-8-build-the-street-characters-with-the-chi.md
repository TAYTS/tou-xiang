---
title: "TX-8: Build the street characters with the chibi generator"
type: conversation
ticket: TX-8
by: "agent:claude"
started: "2026-12-18T10:31:42Z"
ended: "2026-12-18T10:53:07Z"
tags: [conversation]
---
# TX-8: Build the street characters with the chibi generator

The chat on [[TX-8]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

Seven street characters built with the chibi generator (uncommitted, in the working tree): child_a (2,811 tris, idle_sway), child_b (2,769, idle_sway), parent_child (3,692, two skeletons standing hand in hand, idle), hawker (2,996, stir, apron and ladle), crowd_a/b/c (1,666/1,806/1,726, idle, deep red/orange/pink). Shirts follow the new colour rule; pink replaces stone_warm in the palette. Tested by the lead: all 9 build scripts exit 0 and pass check_glb; compare_glb shows player.glb and joss_sticks.glb identical to HEAD apart from the embedded palette image; pictures rebuild byte-identically; npm test 94/94. Pictures: tools/blender/out/<name>/ and tools/blender/out/street_characters.png.

### Acceptance criteria

- [x] child_a.glb and child_b.glb are each at most 3,000 triangles and have an idle_sway clip
- [x] parent_child.glb is at most 5,000 triangles and has an idle clip
- [x] hawker.glb is at most 3,000 triangles and has a stir clip that loops seamlessly
- [x] 3 crowd variants are each at most 2,000 triangles, reuse the generator with colour swaps, and have an idle clip
- [x] Every model uses the shared skeleton and bone names, faces +Z, has its origin between the feet and 1 unit = 1 metre
- [x] Every build script exits 0 and passes the contract check in tools/blender/common.py
- [x] Front, side and back screenshots and a stats note exist for each model
