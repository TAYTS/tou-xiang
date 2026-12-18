---
id: TX-9
title: Build the 闪身步 dancer with shout and slide clips
type: story
status: done
priority: p0
points: 3
assignee: agent:claude
labels: [art, characters]
epic: TX-1
sprint: S1
rank: i01t
model: sonnet
effort: high
created: 2026-12-18T10:26:27Z
updated: 2026-12-18T12:36:15Z
started: 2026-12-18T11:09:38Z
completed: 2026-12-18T12:36:15Z
---

The dancer shouts 闪身步!, then snaps from standing into a very wide sliding straddle with a waist twist and both arms swinging low across the body, gliding one lane sideways in about 0.25 s, then recovers with its own side's clip. Clips run in place; the game moves the dancer between lanes. The slide is the hardest clip, and the person reviews it before it is used.

## Acceptance criteria

- [x] dancer.glb is at most 4,000 triangles on the shared skeleton
- [x] It has the clips idle, shout, slide_L, slide_R, recover_L and recover_R, at 30 fps, in place
- [x] slide_L and slide_R read clearly as a waist twist then a glide, and last about 0.25 s
- [x] The build script exits 0 and passes the contract check
- [x] The person has approved the slide from screenshots or a short clip

## Handoff

The person approved the slide on 18 Dec ("looks good") after round 4: no fan, arms sweep in front of the belly (build fails if an arm enters the body; closest 0.4 cm), inverted-V legs, 3,262 tris, clips idle, shout, slide_L/R, recover_L/R. Suggested for TX-15: afterimages behind the glide in code; the speech bubble carries the shout (no open mouth possible).
