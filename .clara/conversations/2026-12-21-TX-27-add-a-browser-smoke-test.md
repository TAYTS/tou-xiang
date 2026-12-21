---
title: "TX-27: Add a browser smoke test"
type: conversation
ticket: TX-27
by: "agent:claude"
started: "2026-12-21T01:28:57Z"
ended: "2026-12-21T01:34:28Z"
tags: [conversation]
---
# TX-27: Add a browser smoke test

The chat on [[TX-27]] by [[agents/claude|claude]], part of [[TX-7]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

Added a Playwright smoke test (@playwright/test 1.66, Chromium headless shell). `npm run test:browser` builds, then serves dist/ with a small server that mimics Vercel (cleanUrls, 404.html with status 404, a fresh port each run) and runs 3 tests on desktop and on a 390x844 touch phone: the game loads (static title replaced, bar gone, 'Tap to start'), a tap starts a run, the HUD shows, 5 s later the progress bar has moved and the canvas drew; /f/3-2 shows 上上签 with the 去抢头香 link to /; /nope answers 404 with the 404 page. Each fails on console errors, page errors, failed requests or 4xx/5xx (except /_vercel/*, Vercel-only). WebGL uses SwiftShader flags. Proven to fail: a removed model (404 + 'Tap to retry') and a throw in boot.ts. Tests live in e2e/, outside npm test; output folders already gitignored. Lead ran: 6 passed in 14 s, 243 vitest tests pass, build green.

### Acceptance criteria

- [x] The test loads the built game, starts a run, lets it play a few seconds and checks that there are no console errors or failed requests
- [x] It also opens /f/3-2 and a missing path and checks they show the fortune page and the 404 page without errors
- [x] It runs with one npm script and passes
- [x] Its output folders are ignored by git
