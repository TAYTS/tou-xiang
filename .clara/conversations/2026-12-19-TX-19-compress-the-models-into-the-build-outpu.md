---
title: "TX-19: Compress the models into the build output"
type: conversation
ticket: TX-19
by: "agent:claude"
started: "2026-12-19T10:50:40Z"
ended: "2026-12-19T11:01:46Z"
tags: [conversation]
---
# TX-19: Compress the models into the build output

The chat on [[TX-19]] by [[agents/claude|claude]], part of [[TX-4]]. Clara wrote this when the work was handed in; add what the summary leaves out.

## Round 1, 2026-12-19

### What was done

npm run build now meshopt-compresses every .glb in dist/ (new vite-compress-models.ts Vite plugin, registered in vite.config.ts); public/assets/ is untouched; the loader uses MeshoptDecoder (src/render/assets.ts). Static models keep float positions (the code reads their geometry without the node transform), skinned models are fully quantized. Models: 5.33 MB -> 2.19 MB raw, 1.62 -> 1.05 MB gzipped (limit 3.5 MB); street_chunk barely shrinks as it is mostly a texture. Tested: 145 tests pass, build OK, two builds byte-identical, git status of public/ clean; before/after run screenshots match, and side-by-side shots of dancer, lion pair (mid-clip), firecracker, temple gate and censer match (triangles identical, bounds within 1 mm).

### Acceptance criteria

- [x] npm run build writes compressed .glb files to dist and leaves public/assets/ untouched
- [x] The game loads the compressed models with no visible change
- [x] The total model size before and after is reported
- [x] npm test passes
