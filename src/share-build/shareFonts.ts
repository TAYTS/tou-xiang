// The subset fonts the build paints with. Node has no system CJK fonts, so they are registered
// from the files in ./fonts/.

import { readFileSync } from 'node:fs';
import { GlobalFonts } from '@napi-rs/canvas';

export const SHARE_FONT_FAMILY = 'Tou Xiang Share';
/** Each weight the drawing asks for has its own file: the font is subset to the game's texts. */
const WEIGHTS = [400, 600, 700, 800];

let registered = false;
export function registerShareFonts(): void {
  if (registered) return;
  for (const weight of WEIGHTS) {
    const file = new URL(`./fonts/NotoSansSC-${weight}.ttf`, import.meta.url);
    if (!GlobalFonts.register(readFileSync(file), SHARE_FONT_FAMILY)) {
      throw new Error(`no font ${weight}`);
    }
  }
  registered = true;
}
