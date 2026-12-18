---
id: TX-8
title: Build the street characters with the chibi generator
type: story
status: done
priority: p0
points: 3
assignee: agent:claude
labels: [art, characters]
epic: TX-1
sprint: S1
rank: i01l
model: sonnet
effort: medium
created: 2026-12-18T10:26:27Z
updated: 2026-12-18T11:06:26Z
started: 2026-12-18T10:31:42Z
completed: 2026-12-18T11:06:26Z
---

Use tools/blender/chibi.py (Character dataclass, shared skeleton, palette) to build: 2 child variants, parent with child, hawker, and 3 background crowd colour variants. Export to public/assets/characters/. Each delivery includes the build script, the .glb, front/side/back screenshots and a stats note.

## Acceptance criteria

- [x] child_a.glb and child_b.glb are each at most 3,000 triangles and have an idle_sway clip
- [x] parent_child.glb is at most 5,000 triangles and has an idle clip
- [x] hawker.glb is at most 3,000 triangles and has a stir clip that loops seamlessly
- [x] 3 crowd variants are each at most 2,000 triangles, reuse the generator with colour swaps, and have an idle clip
- [x] Every model uses the shared skeleton and bone names, faces +Z, has its origin between the feet and 1 unit = 1 metre
- [x] Every build script exits 0 and passes the contract check in tools/blender/common.py
- [x] Front, side and back screenshots and a stats note exist for each model

## Handoff

Done after 2 fix rounds, verified by the lead on 18 Dec. Round 1: hawker apron and ladle fixed. Round 2 (person's decisions): shirts only red/deep red/orange/yellow/pink; palette swatch 7 stone_warm -> pink #f28aa0; parent_child now an adult and a child standing hand in hand with two skeletons (child bones prefixed child_), 3,692 tris, 1.06 m wide over the clip, hand gap at most 0.2 cm; render metadata off so pictures rebuild byte-identically. Contract and style sheet updated to match. Follow-up TX-31: the game's own colour list (palette.ts, ui.css) still says stone_warm.
