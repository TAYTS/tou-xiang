// The characters the build-only fonts must hold: every text the link previews and share pages
// draw. fonts.test.ts checks the font files against it, and `make fonts` cuts them from it, so
// the two cannot disagree. Imports carry their .ts extension so Node can run this file as it is.

import { FORTUNES } from '../ui/fortunes.ts';
import { drewMessage, LABELS } from '../ui/labels.ts';
import { CREDIT_FIELDS, CREDITS, EDITED } from './credits.ts';

/** The texts, one string per piece. */
function texts(): string[] {
  const out: string[] = [];
  for (const { zh, en } of Object.values(LABELS)) out.push(zh, en);
  for (const { label, blessings } of Object.values(FORTUNES)) {
    for (const { zh, en } of [label, ...blessings]) out.push(zh, en);
    out.push(drewMessage(label));
  }
  // The credits page: what each sound is, who made it and the words around it.
  for (const { zh, en } of [EDITED, ...Object.values(CREDIT_FIELDS)]) out.push(zh, en);
  for (const { what, title, author, licence } of CREDITS) {
    out.push(what.zh, what.en, title.name, author.name);
    if (licence) out.push(...('url' in licence ? [licence.name] : [licence.zh, licence.en]));
  }
  // The seal, the page title and description frame, and the letter-spaced English name.
  out.push('福', '：', ' | Tou Xiang', LABELS.title.en.split('').join(' '));
  // Printable ASCII and a few marks, so a new English line rarely needs a rebuild.
  for (let code = 0x20; code < 0x7f; code++) out.push(String.fromCharCode(code));
  out.push('…’—·');
  return out;
}

/** Each distinct character once, in first-seen order. */
export function fontChars(): string {
  return [...new Set(texts().join(''))].join('');
}
