---
id: TX-9
title: Build the 闪身步 dancer with shout and slide clips
type: story
status: todo
priority: p0
points: 3
labels: [art, characters]
epic: TX-1
sprint: S1
rank: i01t
model: sonnet
effort: high
created: 2026-12-18T10:26:27Z
updated: 2026-12-18T10:26:27Z
---

The dancer shouts 闪身步!, twists at the waist and glides one lane sideways in about 0.25 s, then recovers. Clips run in place; the game moves the dancer between lanes. The slide is the hardest clip, and the person reviews it before it is used.

## Acceptance criteria

- [ ] dancer.glb is at most 4,000 triangles on the shared skeleton
- [ ] It has the clips idle, shout, slide_L, slide_R and recover, at 30 fps, in place
- [ ] slide_L and slide_R read clearly as a waist twist then a glide, and last about 0.25 s
- [ ] The build script exits 0 and passes the contract check
- [ ] The person has approved the slide from screenshots or a short clip
