---
title: "TX-25: Add a mute button, remembered for the visit"
type: conversation
ticket: TX-25
by: "agent:claude"
started: "2026-12-21T04:53:43Z"
ended: "2026-12-21T04:59:55Z"
tags: [conversation]
---
# TX-25: Add a mute button, remembered for the visit

The chat on [[TX-25]] by [[agents/claude|claude]], part of [[TX-6]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

A small speaker button sits top right under the HUD on the title, play, ending and result screens (44x44, inline SVG, 60% opacity, labelled 静音 Mute / 开声 Sound on). Tapping it or pressing M mutes or unmutes every sound at once by ramping the master gain over 40 ms, so the music carries on where it was. The choice is kept in sessionStorage for the visit and applied before any sound plays. Taps, Enter and Space on it never reach the game. Tested: 322 tests (audio mute ramp, storage, storage failure, button not triggering game input), npm run build, npm run test:browser 8/8, screenshots at 360x640 of title, play and result. Not checked: a real phone's safe area. Uncommitted; goes in with TX-44.

### Acceptance criteria

- [x] A mute button is on screen during play and on the title and result screens, Chinese first with English beneath, and does not crowd the other controls at 360x640
- [x] Muting silences every sound at once and unmuting brings them back without restarting the music
- [x] The choice is remembered for the visit (sessionStorage) and applied on reload
- [x] Tapping the button does not steer the runner or start a run
- [x] npm test, npm run build and npm run test:browser pass
