---
title: "TX-36: Show the title screen at once on a slow network, with loading progress"
type: conversation
ticket: TX-36
by: "agent:claude"
started: "2026-12-19T11:43:00Z"
ended: "2026-12-19T11:51:28Z"
tags: [conversation]
---
# TX-36: Show the title screen at once on a slow network, with loading progress

The chat on [[TX-36]] by [[agents/claude|claude]], part of [[TX-4]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

The title now shows with a loading bar from a 2 kB (gzipped) entry script (src/main.ts); three.js and the game moved to src/boot.ts behind a dynamic import (190 kB gz). The entry streams the preloaded models and the game chunk and fills the bar by bytes (new src/ui/loadProgress.ts, 11 tests); loadAssets parses the already-downloaded bytes. vite-compress-models.ts also preloads the chunk and writes the file sizes into index.html; ui.css is a <link> in index.html with .loadbar styles from the palette variables. Measured in headless Chrome against a gzipped preview: Slow 4G title + bar at 1.23 s, bar never still more than 0.1-0.2 s, scene behind the title at 11.4 s, no file downloaded twice. 159 tests pass, build OK. Not tested: failure paths, real phone, non-Chrome browsers.

### Acceptance criteria

- [x] On a throttled Slow 4G profile in Chrome DevTools, the title screen and a progress bar show within 1.5 s of the first byte
- [x] The progress bar reflects the bytes loaded and never sits still for more than 2 s while loading
- [x] The 3D scene draws behind the title as soon as the first street's models are in, before the rest have loaded
- [x] The main JavaScript stays small enough to load fast: report its gzipped size and split out what the title screen does not need
- [x] npm test and npm run build pass
