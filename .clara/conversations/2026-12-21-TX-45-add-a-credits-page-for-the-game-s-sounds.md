---
title: "TX-45: Add a credits page for the game's sounds, linked from the result screen"
type: conversation
ticket: TX-45
by: "agent:claude"
started: "2026-12-21T03:38:46Z"
ended: "2026-12-21T03:48:46Z"
tags: [conversation]
---
# TX-45: Add a credits page for the game's sounds, linked from the result screen

The chat on [[TX-45]] by [[agents/claude|claude]], part of [[TX-6]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

A credits page at /credits/ (鸣谢 / Credits), built at build time in the 404 page's look, lists all four sounds from one data module (src/share-build/credits.ts) with title, author, licence and links, each marked 已剪辑 / edited; the lion drums show CC BY 4.0 and the shout 来源不明 / origin unknown. A test fails if an audio file has no entry. It is in sitemap.xml; 15 new characters were added to the font subset. A quiet 鸣谢 Credits link sits at the bottom of the result screen, clear of the buttons at 360x640 and 390x844. Tested: 298 tests, npm run build, npm run test:browser 8/8, /credits and /credits/ in vite preview, screenshots. On Vercel needs a deploy to confirm. Uncommitted.

### Acceptance criteria

- [x] /credits/ is built at build time in the same look as the 404 page (red envelope card, fonts, icons, analytics), Chinese first with English beneath
- [x] It lists every file in public/assets/audio with title, author and licence, with links; the lion drums say CC BY 4.0 and that they were edited; a test fails if an audio file has no entry
- [ ] /credits and /credits/ both open the page in vite preview and on Vercel, and it is in sitemap.xml
- [x] The result screen has a small 鸣谢 Credits link to it that does not crowd the share and retry buttons at 360x640
- [x] npm test, npm run build and npm run test:browser pass
