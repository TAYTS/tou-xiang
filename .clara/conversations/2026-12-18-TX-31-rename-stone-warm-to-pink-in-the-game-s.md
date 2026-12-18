---
title: "TX-31: Rename stone_warm to pink in the game's colour list, and keep it in step with the palette"
type: conversation
ticket: TX-31
by: "agent:claude"
started: "2026-12-18T10:53:07Z"
ended: "2026-12-18T10:55:02Z"
tags: [conversation]
---
# TX-31: Rename stone_warm to pink in the game's colour list, and keep it in step with the palette

The chat on [[TX-31]] by [[agents/claude|claude]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

stone_warm renamed to pink (#f28aa0) in src/render/palette.ts and src/ui/ui.css; new src/render/palette.test.ts checks that the game's 16 colours match public/assets/palette.png and the ui.css copy, so they can't drift again. Tested: vitest 96/96 (the new test failed when a colour was changed on purpose), tsc --noEmit and vite build pass, Prettier passes on the changed files. Uncommitted in the working tree.

### Acceptance criteria

- [x] src/render/palette.ts has pink: 0xf28aa0 in swatch 7's place and no stone_warm
- [x] src/ui/ui.css has --pink: #f28aa0 in place of --stone-warm, and nothing references --stone-warm
- [x] A test reads public/assets/palette.png and fails if any of the 16 colours in palette.ts differs from its swatch
- [x] npm test and npm run build pass
