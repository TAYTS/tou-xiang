---
title: "TX-37: Replace the firecracker placeholder with the firecracker rig model"
type: conversation
ticket: TX-37
by: "agent:claude"
started: "2026-12-19T09:34:14Z"
ended: "2026-12-19T09:41:10Z"
tags: [conversation]
---
# TX-37: Replace the firecracker placeholder with the firecracker rig model

The chat on [[TX-37]] by [[agents/claude|claude]], part of [[TX-3]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Firecracker obstacles are drawn with firecracker_rig.glb (new src/render/firecrackers.ts): one rig per covered lane lying across it, all in one InstancedMesh of 16 (most seen in view over 3,000 routes: 10). The rig shows in idle and fuse, with fx.ts's fuse spark moved onto the rig's fuse tip, and disappears on the frame the sim enters blast; the existing flash, sparks, paper and smoke are unchanged. The placeholder boxes and box.ts are gone. Tested: npm test 145/145 (rigs on exactly the covered lanes, gone from the blast frame, count matches the sim over 150 routes), npm run build passes. Not done: screenshots (the scripted player kept falling before the first firecracker at about 480 m); please check it on the phone.

### Acceptance criteria

- [x] Each firecracker obstacle is drawn with firecracker_rig.glb on every lane the sim says it covers, and the placeholder boxes are gone
- [x] The fuse, blast and smoke follow the sim's phases (fuse_lit and blast events), and the rig disappears or looks spent after the blast
- [x] Fixed pool built before the run, no per-frame allocations
- [x] npm test and npm run build pass
- [ ] Screenshots from a run show the rig before, during and after the blast
