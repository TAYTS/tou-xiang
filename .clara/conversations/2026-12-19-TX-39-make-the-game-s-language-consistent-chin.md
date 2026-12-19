---
title: "TX-39: Make the game's language consistent: Chinese first, English beneath"
type: conversation
ticket: TX-39
by: "agent:claude"
started: "2026-12-19T13:21:50Z"
ended: "2026-12-19T13:42:08Z"
tags: [conversation]
---
# TX-39: Make the game's language consistent: Chinese first, English beneath

The chat on [[TX-39]] by [[agents/claude|claude]], part of [[TX-5]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

Every player-facing line is now Chinese first with English beneath, from text modules of {zh, en} pairs: new src/ui/labels.ts (screen labels), fortunes.ts and proverbs.ts, using the English the person approved word for word (头香! -> You're first!). A small Pair.svelte draws the two lines; FortuneCard takes {zh, en} props for the share pages. The static title in index.html is checked against labels.ts by a test. English is 60% of the Chinese size, 80% for the title hint, skip and Retry as the person asked; the person checked the look. Tested: 183 tests, build OK with svelte-check and the size table; result card and longest banner fit at 360x640 and 390x844 (scratchpad/tx39).

### Acceptance criteria

- [x] The person has agreed the rule and the English for each fortune and proverb
- [x] Every screen follows the rule (before/after screenshots at phone size)
- [x] All player-facing text comes from the text modules; none is written in the components or index.html except the static title shown while loading
- [x] npm test and npm run build pass
