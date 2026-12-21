// The share pages: one small HTML page per fortune, and the one for a missing address. Plain text
// in, plain text out, so it needs neither the game nor a server.

import { PALETTE, css as cssColor } from '../render/palette';
import { FORTUNES } from '../ui/fortunes';
import { LABELS, type Text } from '../ui/labels';
import { PREVIEW_SIZE } from '../ui/shareImage';
import { fortunePath } from '../ui/shareLink';
import { CREDIT_FIELDS, CREDITS, EDITED, isLicenceLink, type Credit } from './credits';
import { ICON_LINKS } from './siteFiles';

type Tier = 0 | 1 | 2 | 3;

export interface FortunePageInput {
  readonly tier: Tier;
  readonly blessing: Text | null;
  /** The site's address, with no trailing slash. */
  readonly siteUrl: string;
  /** The card, as rendered by FortuneCard. */
  readonly cardHtml: string;
  /** All the CSS the page needs. */
  readonly css: string;
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const pair = (text: Text): string =>
  `<span class="zh">${escapeHtml(text.zh)}</span><span class="en">${escapeHtml(text.en)}</span>`;

/** The page's address from the site's: `/f/3-2` and its preview image. */
export function pageUrl(siteUrl: string, tier: Tier, blessing: Text | null): string {
  return siteUrl + fortunePath(tier, blessing);
}

export function previewUrl(siteUrl: string, tier: Tier, blessing: Text | null): string {
  return `${pageUrl(siteUrl, tier, blessing)}/preview.png`;
}

/** `上签 · 年年有余 | 头香 Tou Xiang`; the fall has no blessing. */
function titleOf(tier: Tier, blessing: Text | null): string {
  const label = FORTUNES[tier].label.zh;
  return `${blessing ? `${label} · ${blessing.zh}` : label} | 头香 Tou Xiang`;
}

/** `我抽到了上签：年年有余 · I drew Great fortune: Plenty, year after year. 抢头香, a ...` */
function descriptionOf(tier: Tier, blessing: Text | null): string {
  const label = FORTUNES[tier].label;
  const zh = blessing ? `${label.zh}：${blessing.zh}` : label.zh;
  const en = blessing ? `${label.en}: ${blessing.en}` : label.en;
  return `我抽到了${zh} · I drew ${en}. ${LABELS.tagline.zh}, ${LABELS.tagline.en}.`;
}

function altOf(tier: Tier, blessing: Text | null): string {
  const label = FORTUNES[tier].label;
  return `${label.zh} ${label.en}${blessing ? `: ${blessing.zh} ${blessing.en}` : ''}`;
}

/** Vercel Web Analytics and Speed Insights for pages without JavaScript of their own: each a queue, then a script that only exists on Vercel. */
const ANALYTICS_SNIPPET = `    <script>
      window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    </script>
    <script defer src="/_vercel/insights/script.js"></script>
    <script>
      window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
    </script>
    <script defer src="/_vercel/speed-insights/script.js"></script>`;

function shell(head: string, css: string, body: string): string {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
${head}
${ANALYTICS_SNIPPET}
    <style>${css}</style>
  </head>
  <body>
${body}
  </body>
</html>
`;
}

/**
 * The red envelope of the phone picture, in HTML: the art is drawn on a 1080 x 1350 grid that
 * page.css scales to the page's width, and the texts on it are real text. The button to the game
 * sits below it.
 */
function envelope(cardHtml: string, button: Text): string {
  const flap = 'M0 0V260H28Q360 280 540 400Q720 280 1052 260H1080V0Z';
  const edge = 'M28 260Q360 280 540 400Q720 280 1052 260';
  const ring = (d: string): string => `<path d="${d}" />`;
  return `    <main id="ui" class="share-page">
      <div class="envelope">
        <div class="env-inner">
          <svg class="art flap" viewBox="0 0 1080 1350" aria-hidden="true"><path d="${flap}" /></svg>
          <svg class="art lines" viewBox="0 0 1080 1350" aria-hidden="true">
            <path class="edge" d="${edge}" />
            <rect class="edge" x="28" y="28" width="1024" height="1294" rx="36" />
            <g class="rings">${ring('M46 1260A44 44 0 0 1 90 1304')}${ring('M46 1234A70 70 0 0 1 116 1304')}${ring('M990 1304A44 44 0 0 1 1034 1260')}${ring('M964 1304A70 70 0 0 1 1034 1234')}</g>
          </svg>
          <div class="seal"><span>福</span></div>
          <section class="result share-card">${cardHtml}</section>
          <p class="name">${pair(LABELS.title)}</p>
        </div>
      </div>
      <a class="play" href="/">${pair(button)}</a>
    </main>`;
}

/** The page of one shared fortune. */
export function fortunePage(input: FortunePageInput): string {
  const { tier, blessing, siteUrl } = input;
  const title = escapeHtml(titleOf(tier, blessing));
  const description = escapeHtml(descriptionOf(tier, blessing));
  const url = escapeHtml(pageUrl(siteUrl, tier, blessing));
  const image = escapeHtml(previewUrl(siteUrl, tier, blessing));
  const alt = escapeHtml(altOf(tier, blessing));
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="noindex" />`,
    `<link rel="canonical" href="${escapeHtml(siteUrl)}/" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="头香 Tou Xiang" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="${PREVIEW_SIZE.width}" />`,
    `<meta property="og:image:height" content="${PREVIEW_SIZE.height}" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${alt}" />`,
    `<meta name="theme-color" content="${cssColor(PALETTE.night_navy)}" />`,
    ...ICON_LINKS,
  ]
    .map((line) => `    ${line}`)
    .join('\n')
    .trim();
  const body = envelope(input.cardHtml, LABELS.play);
  return shell(`    ${head}`, input.css, body);
}

/** The page for an address that is none of ours. */
export function notFoundPage(css: string): string {
  const head = [
    `<title>${escapeHtml(`${LABELS.notFound.zh} | 头香 Tou Xiang`)}</title>`,
    `<meta name="robots" content="noindex" />`,
    `<meta name="theme-color" content="${cssColor(PALETTE.night_navy)}" />`,
    ...ICON_LINKS,
  ]
    .map((line) => `    ${line}`)
    .join('\n')
    .trim();
  const card = `<div class="card"><p class="tier">${pair(LABELS.notFound)}</p></div>`;
  const body = envelope(card, LABELS.play);
  return shell(`    ${head}`, css, body);
}

/** A link that leaves the site. */
const external = (url: string, text: string): string =>
  `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>`;

function creditEntry(credit: Credit): string {
  const { what, title, author, licence } = credit;
  const authorHtml = author.url ? external(author.url, author.name) : escapeHtml(author.name);
  const licenceHtml = !licence
    ? ''
    : isLicenceLink(licence)
      ? external(licence.url, licence.name)
      : `${escapeHtml(licence.zh)} / ${escapeHtml(licence.en)}`;
  const licenceLine = licence
    ? `\n          <p>${pair(CREDIT_FIELDS.licence)}: ${licenceHtml}</p>`
    : '';
  const edited = credit.edited
    ? `\n          <p class="edited">${escapeHtml(EDITED.zh)} / ${escapeHtml(EDITED.en)}</p>`
    : '';
  return `        <li class="credit" data-file="${escapeHtml(credit.file)}">
          <h2>${pair(what)}</h2>
          <p class="sound">${external(title.url, title.name)}</p>
          <p>${pair(CREDIT_FIELDS.author)}: ${authorHtml}</p>${licenceLine}${edited}
        </li>`;
}

/** The credits page: one entry per sound, on a red card like the share pages' envelope. */
export function creditsPage(siteUrl: string, css: string): string {
  const url = escapeHtml(`${siteUrl}/credits/`);
  const head = [
    `<title>${escapeHtml(`${LABELS.credits.zh} · ${LABELS.credits.en} | 头香 Tou Xiang`)}</title>`,
    `<meta name="description" content="${escapeHtml(`${LABELS.credits.zh} · Sound credits for 头香 Tou Xiang: ${LABELS.tagline.en}.`)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta name="theme-color" content="${cssColor(PALETTE.night_navy)}" />`,
    ...ICON_LINKS,
  ]
    .map((line) => `    ${line}`)
    .join('\n')
    .trim();
  const body = `    <main id="ui" class="share-page">
      <div class="credits-card">
        <div class="seal"><span>福</span></div>
        <h1>${pair(LABELS.credits)}</h1>
        <ul class="credit-list">
${CREDITS.map(creditEntry).join('\n')}
        </ul>
      </div>
      <a class="play" href="/">${pair(LABELS.play)}</a>
    </main>`;
  return shell(`    ${head}`, css, body);
}
