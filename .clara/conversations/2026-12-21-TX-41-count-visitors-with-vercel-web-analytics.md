---
title: "TX-41: Count visitors with Vercel Web Analytics"
type: conversation
ticket: TX-41
by: "agent:claude"
started: "2026-12-21T01:05:10Z"
ended: "2026-12-21T01:08:13Z"
tags: [conversation]
---
# TX-41: Count visitors with Vercel Web Analytics

The chat on [[TX-41]] by [[agents/claude|claude]], part of [[TX-7]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-21

### What was done

Added @vercel/analytics: inject({ mode: 'production' }) in src/boot.ts, only when import.meta.env.PROD, so the 2 kB first script is unchanged (2494 B gzipped before and after) and the dev server sends nothing (checked in headless Chrome: no /_vercel/insights requests). The ten /f/ fortune pages and 404.html carry Vercel's plain-HTML snippet (window.va queue + defer /_vercel/insights/script.js). Tests check the snippet in the built pages and that main.ts does not import analytics; 240 tests pass, build green. DEVELOPMENT.md notes it only runs on Vercel. Left: deploy and see visitors in the Analytics tab.

### Acceptance criteria

- [x] The game page sends a page view to Vercel Web Analytics in production, and none from the dev server
- [x] The /f/ fortune pages and 404.html send page views too
- [x] The first script stays about 2 kB and the build's size checks pass
- [ ] Visitors show in the Vercel Analytics tab after deploying (the person's screenshot)
