---
title: "TX-20: Fail the build when a size limit is broken"
type: conversation
ticket: TX-20
by: "agent:claude"
started: "2026-12-19T12:48:35Z"
ended: "2026-12-19T12:54:08Z"
tags: [conversation]
---
# TX-20: Fail the build when a size limit is broken

The chat on [[TX-20]] by [[agents/claude|claude]], part of [[TX-4]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The dancer and lion pair now load right after the title, before the temple (loadLateAssets in src/render/assets.ts; createDancers/createLions build their pools on attach and draw nothing until then; attachLate in actors/scene/game). They are out of the preload tags and the title bar. New size-budget.ts checks the gzipped dist on every build and prints a table: code 0.19 MB / 0.5, models 0.78 / 3.5, audio 0 / 2, first street 1.01 / 2.5 (was 1.17). A broken limit fails the build with "Size limit broken: models is 0.78 MB gzipped, limit 0.50 MB" (shown with a lowered limit, then restored); a test with a 4 MB throwaway .glb in a temp folder checks the over-limit result. The earliest dancer is drawn about 53 s into a run and the earliest lion about 74 s; on Slow 4G both arrive within a second of the title (scene behind the title 6.1 s -> 5.2 s). 165 tests pass, build OK. Built on TX-36's uncommitted changes.

### Acceptance criteria

- [x] npm run build fails with a clear message naming the file group and the limit when code, models or audio go over their limits
- [x] The first playable street needs at most 2.5 MB, and the build reports the number
- [x] Models not needed for the first street load while the player is on the title screen and running, and the game never waits on them
- [x] A deliberately oversized test file makes the check fail
- [x] npm test and npm run build pass
