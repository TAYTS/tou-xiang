---
title: "TX-46: Play the game's sound on iPhone when silent mode is on"
type: conversation
ticket: TX-46
by: "agent:claude"
started: "2026-12-21T05:12:12Z"
ended: "2026-12-21T05:14:28Z"
tags: [conversation]
---
# TX-46: Play the game's sound on iPhone when silent mode is on

The chat on [[TX-46]] by [[agents/claude|claude]], part of [[TX-6]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

The audio module now tells Safari the game's sound is media playback (navigator.audioSession.type = 'playback'), set before the audio context is made and again on the first tap, so on iOS 17+ the sound plays with the silent switch on. Browsers without the API, or that refuse, behave as before (feature check + try/catch). The mute button is unchanged. Tested: 325 tests (3 new: API present, absent, throwing), npm run build, npm run test:browser 8/8. Needs your iPhone in silent mode after a deploy; other apps' music may pause when the game's sound starts. Uncommitted.

### Acceptance criteria

- [ ] On an iPhone in silent mode, the game's sound plays after the first tap
- [x] Browsers without navigator.audioSession behave as before, with no errors
- [x] The game's mute button still silences everything
- [x] npm test, npm run build and npm run test:browser pass
