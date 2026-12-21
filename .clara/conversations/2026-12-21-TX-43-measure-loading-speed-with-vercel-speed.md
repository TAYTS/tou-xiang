---
title: "TX-43: Measure loading speed with Vercel Speed Insights"
type: conversation
ticket: TX-43
by: "agent:claude"
started: "2026-12-21T01:21:29Z"
ended: "2026-12-21T01:23:37Z"
tags: [conversation]
---
# TX-43: Measure loading speed with Vercel Speed Insights

The chat on [[TX-43]] by [[agents/claude|claude]], part of [[TX-7]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

Added @vercel/speed-insights 2.1.1: injectSpeedInsights() in src/boot.ts next to inject(), production only, so the 2 kB first script is unchanged (2.48 kB gzip before and after; lazy chunk +0.4 kB gzip). The /f/ pages and 404.html carry the plain-HTML snippet from the Vercel quickstart (window.si queue + defer /_vercel/speed-insights/script.js) beside the analytics one. Vercel's script observes Web Vitals with buffered: true, so starting after the title still records FCP and LCP. Tests: pages carry exactly the four scripts; main.ts imports neither package; 243 tests pass, build green; dev server sends nothing to /_vercel/. Left: deploy and see data in the Speed Insights tab.

### Acceptance criteria

- [x] The game page reports Web Vitals to Speed Insights in production, and nothing from the dev server
- [x] The /f/ fortune pages and 404.html report too
- [x] The first script stays about 2 kB and the build's size checks pass
- [ ] Data shows in the Speed Insights tab after deploying (the person's screenshot)
