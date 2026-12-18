---
title: "TX-32: Keep Clara's generated files out of the Prettier check so the build passes"
type: conversation
ticket: TX-32
by: "agent:claude"
started: "2026-12-18T10:55:09Z"
ended: "2026-12-18T10:55:56Z"
tags: [conversation]
---
# TX-32: Keep Clara's generated files out of the Prettier check so the build passes

The chat on [[TX-32]] by [[agents/claude|claude]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-18

### What was done

.prettierignore now skips the files Clara writes (.clara/, .agents/, .claude/, .mcp.json, AGENTS.md) and the local CLAUDE.md, so `npm run build` and the pre-commit check pass again. Tested: npm run build passes (format check, tsc, vite build), vitest 96/96. Uncommitted.

### Acceptance criteria

- [x] .prettierignore lists .clara/, .agents/, .claude/, .mcp.json, AGENTS.md and CLAUDE.md
- [x] npx prettier --check . passes on the current working tree
- [x] npm run build passes
- [x] No file inside .clara, .agents or .claude is changed
