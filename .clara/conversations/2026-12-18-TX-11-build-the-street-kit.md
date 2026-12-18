---
title: "TX-11: Build the street kit"
type: conversation
ticket: TX-11
by: "agent:claude"
started: "2026-12-18T14:02:55Z"
ended: "2026-12-18T14:32:36Z"
tags: [conversation]
---
# TX-11: Build the street kit

The chat on [[TX-11]] by [[agents/claude|claude]], part of [[TX-3]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

Street kit: shophouse_a-d (福/茶/金/春 signboards as gold stroke shapes, 1,864-2,220 tris, 5 m wide, face -X, origin at the front's bottom centre), street_chunk (414 tris, 20 m, tiles seamlessly), lantern_red (248, instanced, origin at the cord top), stall_baozi (1,488) and stall_noodle (878), each 1.18 x 1.0 m, firecracker_rig (976, 1.1 x 0.53 m, lies across a lane). Scene pictures: tools/blender/out/street_kit/street_scene.png and street_seam.png. Tested by the lead: every build script exits 0, check_glb OK, no existing model changed, npm test 96/96, prettier clean. Notes for wiring into the game: rotate far-side houses 180 degrees instead of mirroring; lantern hook at house-local (-2.2, 2.72, -2.45). Two lion pictures change on every rebuild (restored to HEAD; belongs with TX-33).

### Acceptance criteria

- [x] 4 shophouse variants, each at most 4,000 triangles
- [x] The street piece is at most 500 triangles, 20 m long and tiles without a visible seam
- [x] The red lantern is at most 300 triangles and is set up to be drawn many times at once
- [x] The 包子 stall and 面 stall are each at most 3,000 triangles
- [x] The firecracker rig is at most 1,500 triangles
- [x] Every model uses the shared palette, has its transforms applied and passes the contract check
- [x] Screenshots and a stats note exist for each model
