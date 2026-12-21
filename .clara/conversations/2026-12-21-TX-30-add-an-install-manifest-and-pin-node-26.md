---
title: "TX-30: Add an install manifest and pin Node 26"
type: conversation
ticket: TX-30
by: "agent:claude"
started: "2026-12-21T01:36:21Z"
ended: "2026-12-21T01:39:03Z"
tags: [conversation]
---
# TX-30: Add an install manifest and pin Node 26

The chat on [[TX-30]] by [[agents/claude|claude]], part of [[TX-7]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

The build now writes manifest.webmanifest (name 头香 Tou Xiang, short_name 头香, start_url/scope/id /, fullscreen with standalone fallback, portrait, night-navy colours from the palette) and icon-192.png, icon-512.png and a maskable icon-maskable-512.png (头 inside the safe zone), drawn with the same code as the apple-touch-icon. index.html links the manifest and adds apple-mobile-web-app-title 头香, mobile-web-app-capable and black-translucent status bar (the layout already uses safe-area insets). engines.node is 26.x; .nvmrc stays 26. Tests: manifest fields, icon sizes, maskable border; the browser smoke test fetches the manifest and its icons. Lead ran: 248 tests, build green, test:browser 8/8; Chrome's getInstallabilityErrors is empty. Left: add to home screen on a real iPhone and Android.

### Acceptance criteria

- [ ] The game can be added to the home screen on iPhone and Android with its own icon and name
- [x] package.json engines is set to node 26.x
- [x] npm run build passes
