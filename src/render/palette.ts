// Every colour the drawing uses. ui/ui.css keeps its own copy as custom properties.

/** The 16 palette colours, in swatch order. */
export const PALETTE = {
  night_navy: 0x1b2140,
  lantern_red: 0xd8342b,
  deep_red: 0x8e1c17,
  gold: 0xf2b544,
  amber_light: 0xff9a3c,
  jade: 0x3f9b7a,
  roof_slate: 0x4b4f57,
  stone_warm: 0x8a5a3a,
  stone_dark: 0x7a4a2e,
  wall_cream: 0xf3e6d3,
  wood_brown: 0x5c3a26,
  skin_light: 0xf5c9a0,
  skin_tan: 0xd9a06f,
  hair_black: 0x2a1c17,
  cloth_dark: 0x2f2a33,
  steam_white: 0xfdf8ef,
} as const;

/**
 * Placeholder-only: colours outside the 16-colour palette, used by the lights, the effects and
 * the placeholder models. They go when the real assets arrive. Not part of the 16.
 */
export const PLACEHOLDER = {
  // lights
  sky_light: 0xbfc8ff,
  ground_light: 0x6a5040,
  sun_warm: 0xffd9a8,
  // actors
  child_blue: 0x3f7fd9,
  dancer_purple: 0x8a4fc0,
  player_grey: 0xd0d0d0,
  bubble_paper: 0xe8ddc8,
  // effects
  spark_yellow: 0xffd060,
  spark_orange: 0xff8030,
  spark_white: 0xfff4d0,
  flash_orange: 0xffc060,
  smoke_grey: 0x9a959c,
  dust_tan: 0xc2a988,
  // temple
  temple_red: 0xb8261f,
  temple_slate: 0x5b626c,
  temple_ridge: 0x3d434c,
  temple_stone: 0x8c8478,
  temple_path: 0xa39a8b,
  hall_wall: 0xc9b79a,
  bronze: 0x7d6a45,
  censer_sand: 0xcdbb95,
  temple_lantern_glow: 0xff7030,
  incense_smoke: 0xd8d4dc,
  // street
  road_grey: 0x6e6e6e,
  sidewalk_grey: 0x8c8c8c,
  lane_dash_grey: 0xa8a8a8,
  house_grey_1: 0x707070,
  house_grey_2: 0x5c5c5c,
  house_grey_3: 0x666666,
  house_grey_4: 0x626262,
  house_grey_5: 0x747474,
  house_grey_6: 0x585858,
  cornice_grey: 0x444444,
  awning_grey: 0x808080,
  pillar_grey: 0x909090,
  street_lantern_glow: 0xffa850,
} as const;

/** The same colour as a CSS string, for drawing on a 2D canvas. */
export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
