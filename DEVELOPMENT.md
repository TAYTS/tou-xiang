# Development

How to work on the code.

## Setup

You need Node.js 26 or newer. Recommend [nvm](https://github.com/nvm-sh/nvm), which reads the version from `.nvmrc`:

```sh
nvm install   # first time only
nvm use
```

Then, from the repo root:

```sh
npm install
npm run dev
```

`npm install` also installs the pre-commit hook.

Open http://localhost:5173 or the url provided by Vite.

### Testing on your phone

With the phone and computer on the same Wi-Fi network:

```sh
npm run dev -- --host
```

Open the "Network" URL that Vite prints on your phone.

## Commands

```sh
npm test                                     # all tests, once
npx vitest run src/sim/fairness.test.ts      # one test file
npm run build                                # format:check, type-check, build into dist/
npx vite preview                             # serve the built game
npm run format                               # rewrite files with Prettier
npm run format:check                         # check formatting only
```

In the dev server, the console logs each run's seed and every sim event, and `debugState()` returns the current `FrameState`.

## Code layout

```
src/
├── main.ts          boot only
├── game.ts          phases; connects the sim to drawing and UI
├── loop.ts          fixed-step frame loop, pauses when hidden
├── sim/             game rules
│   ├── types.ts     what drawing and UI see
│   ├── tuning.ts    gameplay numbers
│   ├── step.ts      createSim: advances one step
│   ├── chunks.ts    hand-made 20 m street pieces
│   ├── track.ts     builds a route from a seed
│   └── __golden__/  recorded routes and runs
├── render/          three.js drawing
│   ├── config.ts    drawing values and timings
│   └── palette.ts   colours
└── ui/              HTML screens over the canvas
```

## Rules

- `src/sim/` has no three.js and no DOM (`purity.test.ts` enforces it).
- Drawing, UI and audio read sim state and events, and never change them.
- The sim steps at a fixed 1/120 s; drawing interpolates between steps.
- No per-frame allocations in the game loop: reuse objects, arrays and pools.
- `main.ts` only starts the game; keep game logic out of it.
- `game.ts` controls which phase the game is in:
  - Reached the temple: title -> running -> ending -> shake (签筒) -> result
  - Fell: title -> running -> ending -> result

## Configuration

| What                  | Where                                               |
| --------------------- | --------------------------------------------------- |
| Gameplay numbers      | `src/sim/tuning.ts`                                 |
| Drawing and timings   | `src/render/config.ts`, under section headings      |
| Colours               | `src/render/palette.ts`; `:root` in `src/ui/ui.css` |
| Street pieces         | `src/sim/chunks.ts`                                 |
| Fortunes and proverbs | `src/ui/fortunes.ts`, `src/ui/proverbs.ts`          |

Each value is explained where it is defined. Run `npm test` after changing one: tests check the limits between values and that every street is fair.

## Adding a street piece

1. In `src/sim/chunks.ts`, add `chunk(id, section, [...])` to `CHUNKS[section]`, with a unique id.
2. Place obstacles with the helpers in that file. Their comments explain the arguments and the rules.
3. Run `npm test`. It checks that the piece follows the rules and is fair, and names the piece if not. The golden files will usually change: see [Tests](#tests).

## Tests

`npm test` runs Vitest: the game rules (every piece and generated route is fair, hazards, hits, determinism, a scripted bot that must never be hit), that `src/sim/` stays free of three.js and the DOM, and a few drawing checks.

**Golden test:** `src/sim/golden.test.ts` records the route and two scripted runs for 5 fixed seeds in `src/sim/__golden__/`. After a deliberate gameplay change, check the diff shows only what you meant, update, and review `git diff` before committing:

```sh
npx vitest run -u src/sim/golden.test.ts
```

Never update them to make a refactor pass.

## Formatting

Prettier is configured in `.prettierrc.json`. A pre-commit hook rejects unformatted staged files; if it blocks a commit, run `npm run format`, `git add` the files again, and commit.
