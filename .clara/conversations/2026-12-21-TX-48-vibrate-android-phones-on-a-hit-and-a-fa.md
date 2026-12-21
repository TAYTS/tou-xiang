---
title: "TX-48: Vibrate Android phones on a hit and a fall"
type: conversation
ticket: TX-48
by: "agent:claude"
started: "2026-12-21T05:22:26Z"
ended: "2026-12-21T05:24:20Z"
tags: [conversation]
---
# TX-48: Vibrate Android phones on a hit and a fall

The chat on [[TX-48]] by [[agents/claude|claude]], part of [[TX-6]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

Android phones now buzz 40 ms when the player hits something and loses a stick, and 150 ms on a fall (once per step; a snap and a fall together give one 150 ms buzz). Nothing vibrates while muted or before the first tap, and browsers without navigator.vibrate (iPhone) behave as before. Only src/audio/audio.ts and its test changed. Tested: 7 new tests (hit, fall, both, muted, before unlock, no API, API throwing), npm run build, npm run test:browser. Needs an Android phone to feel it.

### Acceptance criteria

- [x] A stick_snap vibrates about 40 ms and a fall about 150 ms (named constants) where navigator.vibrate exists
- [x] Nothing vibrates while muted, and browsers without navigator.vibrate (iPhone) behave as before with no errors
- [x] Vibration reads sim events only and never changes game state
- [x] npm test, npm run build and npm run test:browser pass
