---
title: "TX-9: Build the 闪身步 dancer with shout and slide clips"
type: conversation
ticket: TX-9
by: "agent:claude"
started: "2026-12-18T11:09:38Z"
ended: "2026-12-18T12:35:34Z"
tags: [conversation]
---
# TX-9: Build the 闪身步 dancer with shout and slide clips

The chat on [[TX-9]] by [[agents/claude|claude]], part of [[TX-1]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

闪身步 dancer built after 4 rounds with the person's motion reference: dancer.glb, 3,262 tris, clips idle, shout, slide_L/R (0.27 s, snap into an inverted-V straddle with a waist twist and a low arm sweep), recover_L/R (0.5 s). No prop; a build check fails if an arm or hand goes inside the body. Tested: every build_*.py exits 0, check_glb passes, no other model changed, npm test 96/96. The person approved the slide in chat.

### Acceptance criteria

- [x] dancer.glb is at most 4,000 triangles on the shared skeleton
- [x] It has the clips idle, shout, slide_L, slide_R, recover_L and recover_R, at 30 fps, in place
- [x] slide_L and slide_R read clearly as a waist twist then a glide, and last about 0.25 s
- [x] The build script exits 0 and passes the contract check
- [x] The person has approved the slide from screenshots or a short clip
