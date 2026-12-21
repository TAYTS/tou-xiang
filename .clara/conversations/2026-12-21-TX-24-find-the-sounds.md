---
title: "TX-24: Find the sounds"
type: conversation
ticket: TX-24
by: "agent:claude"
started: "2026-12-21T01:48:09Z"
ended: "2026-12-21T04:52:02Z"
tags: [conversation]
---
# TX-24: Find the sounds

The chat on [[TX-24]] by [[agents/claude|claude]], part of [[TX-6]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

All sounds the person wanted are found, cut reproducibly by `npm run audio` (tools/audio/build.mjs) into public/assets/audio/ (776 kB of the 2 MB budget) and recorded in tools/audio/SOURCES.md: firecracker (CC0), 闪身步 shout (Myinstants, no licence, kept at the person's decision), background music (Pixabay licence), lion drums (Freesound 786494, CC BY 4.0), fortune shake (made by the person with Gemini), gong (Freesound 130352, CC BY 4.0). Both CC BY sounds are credited where players see them, on /credits/ (TX-45). Dropped by the person: running footsteps, bump, whoosh, fuse hiss, heartbeat, second music intensity, temple bell. Not yet committed: the files go in with TX-44; whether the original recordings go into git is the person's call.

### Acceptance criteria

- [x] Every sound has its source and licence noted in tools/audio/SOURCES.md, and a sound that requires credit is credited where players can see it
- [x] All audio together is at most 2 MB after compression
- [ ] Files are in the repository, ready to hook up
