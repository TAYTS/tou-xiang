---
title: "TX-23: Pre-render the 10 fortune pages and their preview images"
type: conversation
ticket: TX-23
by: "agent:claude"
started: "2026-12-19T14:30:22Z"
ended: "2026-12-19T15:04:16Z"
tags: [conversation]
---
# TX-23: Pre-render the 10 fortune pages and their preview images

The chat on [[TX-23]] by [[agents/claude|claude]], part of [[TX-5]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

npm run build now writes dist/f/<tier>-<n>/index.html for all 10 fortunes (svelte/server render of FortuneCard, no game JS, a 抽你的签 / Draw your own link to /) with title, bilingual description, noindex, canonical, and Open Graph/Twitter tags pointing at an absolute 1200x630 preview.png; plus a bilingual 404.html. Previews are drawn at build time with @napi-rs/canvas from the same drawing code as the share picture (landscape red envelope, ~90 kB each) using a subset Noto Sans SC (build-only, src/share-build/fonts, with README and a coverage test that names any missing character). Site origin from SITE_URL (default https://touxiang.tayts.me). vercel.json gets cleanUrls; the size table has a share-pages row (0.96 / 3 MB). Tested: 222 tests, build OK, pages screenshotted at 360 and 390 wide, routing checked on a local cleanUrls mimic. Not checkable until deployed: chat-app previews and Vercel's own routing.

### Acceptance criteria

- [x] npm run build writes all 10 pages and 10 preview images
- [x] Each page has the right title, description and og:image and is marked noindex
- [ ] A pasted link shows the fortune preview in a chat app
- [x] There is no server code and no client-side router
