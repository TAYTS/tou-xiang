# Development

How to work on the code.

## Setup

You need Node.js 26.x. Recommend [nvm](https://github.com/nvm-sh/nvm), which reads the version from `.nvmrc`:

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
npm run test:browser                         # build, then smoke-test dist/ in headless Chromium (screenshot in test-results/)
npm run audio                                # rebuild public/assets/audio/*.m4a from tools/audio/sources/ (macOS afconvert; see tools/audio/SOURCES.md)
npm run format                               # rewrite files with Prettier
npm run format:check                         # check formatting only
```

The browser test needs `npx playwright install chromium` once on each machine.

In the dev server, the console logs each run's seed and every sim event, and `debugState()` returns the current `FrameState`.

## Paths

| Path                             | What                                                                                                                     | Where it comes from            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `/`                              | The game                                                                                                                 | `index.html`, `src/main.ts`    |
| `/?end`, `/?end=0..3`            | Dev server only: tap start to jump to the ending with that many incense sticks left (`?end` means 3)                     | `src/devEnding.ts`             |
| `/f/<tier>-<n>`                  | A shared fortune's page: the red envelope and a link back to the game. Hidden from search engines                        | built by `vite-share-pages.ts` |
| `/f/<tier>-<n>/preview.png`      | Fortune's link preview picture for chat apps (600 x 315)                                                                 | built by `vite-share-pages.ts` |
| `/404.html`                      | Not-found page, served for any unknown path                                                                              | built by `vite-share-pages.ts` |
| `/credits/`, `/credits`          | Credits for the game's sounds (鸣谢 / Credits), linked from the result screen; entries from `src/share-build/credits.ts` | built by `vite-share-pages.ts` |
| `/og.png`                        | The game's link preview picture (1200 x 630), named by the `og:image` tag in `index.html`                                | `public/og.png`                |
| `/favicon.ico`                   | Tab icon with 16, 32 and 48 px pictures: 头 in gold on the night blue                                                    | built by `vite-share-pages.ts` |
| `/apple-touch-icon.png`          | The same icon at 180 px, for phone home screens                                                                          | built by `vite-share-pages.ts` |
| `/manifest.webmanifest`          | Web app manifest: lets a phone add the game to the home screen and run it full screen                                    | built by `vite-share-pages.ts` |
| `/icon-192.png`, `/icon-512.png` | The manifest's icons at 192 and 512 px: the same 头                                                                      | built by `vite-share-pages.ts` |
| `/icon-maskable-512.png`         | The manifest's maskable icon: 头 smaller, inside the centre 80%, for round and rounded masks                             | built by `vite-share-pages.ts` |
| `/robots.txt`                    | Allows everything and names the sitemap                                                                                  | built by `vite-share-pages.ts` |
| `/sitemap.xml`                   | Lists only the site root; the `/f/` pages stay out                                                                       | built by `vite-share-pages.ts` |

The ten fortune paths (`src/ui/shareLink.ts`):

| Path     | Fortune                                       |
| -------- | --------------------------------------------- |
| `/f/3-1` | 上上签 心想事成 May all your wishes come true |
| `/f/3-2` | 上上签 大吉大利 Great luck and great gain     |
| `/f/3-3` | 上上签 鸿运当头 Good fortune is yours         |
| `/f/2-1` | 上签 万事如意 May all go as you wish          |
| `/f/2-2` | 上签 年年有余 Plenty, year after year         |
| `/f/2-3` | 上签 步步高升 Rise higher with every step     |
| `/f/1-1` | 中签 平安是福 Peace is a blessing             |
| `/f/1-2` | 中签 岁岁平安 Safe and well, year after year  |
| `/f/1-3` | 中签 知足常乐 Content and always happy        |
| `/f/0-1` | 再接再厉 Try again, keep going! (a fall)      |

`n` is the blessing's place in its tier's list in `src/ui/fortunes.ts`, so reordering that list changes the links.

The `/f/` pages, previews and `404.html` exist only in the build, not in `npm run dev`. To see them:

```sh
npm run build
npx vite preview          # then open http://localhost:4173/f/3-2/
```

`public/og.png` is not built: it is a committed screenshot of the title screen, shared by the `og:image` and `twitter:image` tags of `index.html` (the fortune pages have their own previews). `npm run og-image` overwrites it: it builds the game into `.cache/og-build`, serves that on a free port and screenshots the title at 1200 x 630 in headless Chrome (macOS path, or set `CHROME`). Run it when the title's look changes, then commit the new file.

The fonts that paint the previews are in `src/share-build/fonts/`; when the font test says a character is missing, `make fonts` rebuilds them.

Both `/f/3-2` and `/f/3-2/` work: each page is written as `f/3-2.html` and as `f/3-2/index.html`, so `vite preview` serves either form, and on Vercel `cleanUrls` in `vercel.json` serves `f/3-2.html` at `/f/3-2`. The pages use absolute paths only, so they read the same from both. Links, `og:` tags, the canonical link of `index.html`, `robots.txt` and `sitemap.xml` use the site address from `SITE_URL` (default `https://touxiang.tayts.me`), e.g. `SITE_URL=https://example.com npm run build`.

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
├── audio/           sound (Web Audio, no three.js)
├── render/          three.js drawing
│   ├── config.ts    drawing values and timings
│   └── palette.ts   colours
└── ui/              HTML screens over the canvas
```

**Audio.** Sound lives in `src/audio/`. It is event-driven: `game.ts` hands it each step's sim events and it plays a sound for the ones it knows (a `blast` plays the firecracker), reading the sim's state and never changing it. The music's file is part of the first load: the page preloads it with the first street's models and the loading bar counts its bytes, so the title waits for it; right after the title is up it is decoded, and the three effects (firecracker, shout, lion) are fetched then, so they never compete with the first street. The first tap unlocks the browser's audio. The mute button (top right) and the M key ramp the master level to 0 and back without stopping anything; the choice is kept for the visit in `sessionStorage` (`touxiang.muted`). If a file fails to load, the game still reaches the title and runs without that sound (the music failing is not the load-failed screen).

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

## Analytics

Vercel Web Analytics (no cookies): the game calls `inject()` in `src/boot.ts`, in the production build only; the fortune pages and the 404 page carry the plain-HTML snippet from `src/share-build/fortunePages.ts`. `/_vercel/insights/script.js` exists only on Vercel, so `vite preview` answers 404 for it; that is expected. Vercel Speed Insights (Web Vitals) is set up the same way: `injectSpeedInsights()` next to `inject()` in `src/boot.ts`, its snippet next to the analytics one on those pages, and `/_vercel/speed-insights/script.js` is likewise missing from `vite preview`.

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
