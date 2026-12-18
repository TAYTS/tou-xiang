---
title: "TX-10: Build the lion dance pair"
type: conversation
ticket: TX-10
by: "agent:claude"
started: "2026-12-18T12:35:39Z"
ended: "2026-12-18T14:01:26Z"
tags: [conversation]
---
# TX-10: Build the lion dance pair

The chat on [[TX-10]] by [[agents/claude|claude]], part of [[TX-2]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

Lion pair built after 2 rounds on the person's references: lion_pair.glb, two four-legged lions each driven by two hidden performers' skeletons (81 bones), 5,916 tris per lion (11,832 total), clips idle, walk, step_L/R (0.6 s real jumps), head_shake, mouth, blink at 30 fps; clay-chibi face (cream brow rolls, ball nose, jade gem, gold horn, smiling mouth). Tested: every build_*.py exits 0, check_glb passes, no other model changed, npm test 96/96. The person finds the look still ugly and chose to commit now and restyle in-game: TX-33.

### Acceptance criteria

- [x] Each lion is at most 6,000 triangles
- [x] It has the clips walk, step_L, step_R, head_shake, mouth and blink, in place at 30 fps
- [x] From the chase camera's height and distance the pair reads clearly as 2 lanes wide (screenshot from that view)
- [x] The build script exits 0 and passes the contract check
- [x] Front, side, back and chase-camera screenshots and a stats note exist
