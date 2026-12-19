---
title: "TX-22: Add a share button to the fortune card"
type: conversation
ticket: TX-22
by: "agent:claude"
started: "2026-12-19T13:42:37Z"
ended: "2026-12-19T13:47:13Z"
tags: [conversation]
---
# TX-22: Add a share button to the fortune card

The chat on [[TX-22]] by [[agents/claude|claude]], part of [[TX-5]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Share button (分享 / Share) on every result card. src/ui/shareLink.ts maps each fortune to /f/<tier>-<n> and back (10 paths: 0-1, 1-1..1-3, 2-1..2-3, 3-1..3-3), tested both ways. src/ui/shareImage.ts draws a 1080x1350 PNG of the card from plain inputs (77-121 kB), prepared when the card appears so iOS can share inside the tap. src/ui/share.ts: Web Share with the file, else link only, else download plus copied link with a 已下载 / Saved note; cancelling is not an error; Share never triggers retry or game input. Tested: 197 tests, build OK, svelte-check 0 errors, code +1.65 kB gz; screenshots at 390 and 360 wide and the PNGs in scratchpad/tx22; download checked in headless Chrome. Needs the person's phone: iOS/Android share sheet with the image, phone fonts.

### Acceptance criteria

- [ ] On phones the Web Share API shares the image and the link
- [x] On desktop the image downloads
- [x] The link matches the fortune that was drawn
- [ ] Works on the person's iPhone or Android phone
