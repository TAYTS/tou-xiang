# Build-only fonts

`NotoSansSC-400.ttf`, `-600`, `-700`, `-800`: Noto Sans SC at four weights, cut down to the
characters the link previews draw (`../fontChars.ts`). Node has no system CJK fonts, so the build
registers these to paint the previews (`../previewImage.ts`). They are never served to players.

Licence: `OFL.txt` (SIL Open Font License 1.1, copyright Adobe).

## When to rebuild

When `../fonts.test.ts` fails with "missing from NotoSansSC-…ttf": a text in `labels.ts` or
`fortunes.ts` uses a character the fonts lack. Then run, from the repository root:

```sh
make fonts
```

It makes a Python venv with a pinned fonttools in `.cache/fonts/` (gitignored), downloads the
source font there once, cuts the four weights, and runs the test. It needs `python3`, `curl` and
`node`. `make fonts-clean` deletes the cache.

## Source

The Noto Sans SC variable font (`wght` 100-900) from the Google Fonts repository:

- https://github.com/google/fonts/raw/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf
- https://github.com/google/fonts/raw/main/ofl/notosanssc/OFL.txt

The URL is not pinned to a version: it serves whatever Google Fonts has now. Keep
`.cache/fonts/NotoSansSC.ttf` if you need exactly the same glyphs again.
