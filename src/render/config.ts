// Tunable drawing constants and presentation timings. This is their only home; colours
// are in palette.ts. Pool sizes stay next to their pools.

import { PALETTE } from './palette';

// --- Lanes and street ---

/** Sideways distance between lane centres, metres. */
export const LANE_WIDTH = 1.4;

/**
 * World x of a lane. The street runs along +Z (as the models do), so for a camera
 * looking down +Z the left side of the screen is +X: lane 0 is at +x.
 */
export function laneX(lane: number): number {
  return (1 - lane) * LANE_WIDTH;
}

export const PIECE_LENGTH = 20;
export const PIECE_COUNT = 6;
/** Half the width of the road, metres. */
export const ROAD_HALF_WIDTH = 2.4;
/** Distance from the middle of the road to the shophouses, metres. */
export const WALL_X = 3.4;

/** Distance of the lantern string from the middle of the road to its anchors on the houses, metres. */
export const STRING_ANCHOR_X = 2.3;
export const STRING_ANCHOR_Y = 4.9;
/** How far the string sags in the middle, metres. */
export const STRING_SAG = 0.7;
/** Metres from the start of a piece to each string across the street. */
export const STRING_AT = [3, 10, 17] as const;
export const STRING_BALLS = 7;
/** Brightness of the balls; above 1 they pass the bloom threshold. */
export const STRING_BALL_GLOW = 2.2;
export const STRING_BALL_RADIUS = 0.14;
/** The cord's radius, metres. */
export const STRING_CORD_RADIUS = 0.012;
/** Each ball hangs this far under the cord, metres. */
export const STRING_BALL_DROP = 0.14;
/** Lowest a string may come over the lanes; the camera is CAMERA_HEIGHT high. */
export const STRING_MIN_HEIGHT = 3.6;

/** Shophouses are this wide along the street, and four stand in each piece, metres. */
export const HOUSE_WIDTH = 5;
export const HOUSES_PER_SIDE = PIECE_LENGTH / HOUSE_WIDTH;
/** The hook for a lantern, in house space (the house faces -X; turned, x and z change sign). */
export const HOOK_X = -1.1;
export const HOOK_Y = 2.36;
export const HOOK_Z = -2.46;
/** One hook in this many holds a lantern (red or 元宝), at a fixed interval of houses; the others stay empty. */
export const LANTERN_EVERY = 3;
/** Of the hung lanterns, one in this many is a 元宝 cluster. */
export const YUANBAO_EVERY = 4;
/** How bright the lanterns glow; above 1 they pass the bloom threshold. */
export const STREET_LANTERN_GLOW = 1.6;

/** Table and stool corners on the walkway: x of the table's middle, and the stools' distance and angles (degrees from +X). */
export const KOPI_X = 2.8;
export const KOPI_STOOL_RADIUS = 0.5;
export const KOPI_STOOL_ANGLES = [60, 120, 270] as const;
/** How much each stool is turned about its own axis, degrees. */
export const KOPI_STOOL_TURNS = [20, -15, 35] as const;
/** Pieces between one corner and the next: at least this, plus 0 or 1 more (40 m or 60 m). */
export const KOPI_MIN_GAP_PIECES = 2;
/** Pieces (and so houses) the layout tables cover before they repeat. */
export const LAYOUT_PIECES = 256;

export const SKY_COLOR = PALETTE.night_navy;
export const FOG_NEAR = 16;
export const FOG_FAR = 62;

// --- Camera ---

/** Camera height above the ground, metres. */
export const CAMERA_HEIGHT = 2.4;
/** Camera distance behind the runner, metres. */
export const CAMERA_BACK = 4;
/** How far ahead of the runner the camera aims, metres. */
export const CAMERA_LOOK_AHEAD = 6;
/** Height the camera aims at, metres. */
export const CAMERA_LOOK_HEIGHT = 0.8;
/** Share of the runner's sideways movement the camera follows, 0 to 1. */
export const CAMERA_FOLLOW_X = 0.6;
/** How quickly the camera catches up sideways, per second; higher is quicker. */
export const CAMERA_FOLLOW_RATE = 6;
/** Side-to-side view angle to keep on tall screens, degrees. */
export const CAMERA_HFOV = 55;
/** Smallest up-down view angle, degrees. */
export const CAMERA_MIN_VFOV = 60;
/** Largest up-down view angle, degrees. */
export const CAMERA_MAX_VFOV = 90;

// --- Renderer ---

export const MAX_PIXEL_RATIO = 2;
export const SHADOW_MAP_SIZE = 1024;
/** Houses this far ahead of the camera and nearer throw shadows: the shadow map covers about 36 m of street. */
export const SHADOW_REACH = 32;
export const BLOOM_STRENGTH = 0.6;
export const BLOOM_RADIUS = 0.4;
export const BLOOM_THRESHOLD = 0.85;

// --- Temple and ending ---

// z values are metres past the end of the route (`routeLength`),
// so nothing of the temple is on the street before the plaza ends.
export const GATE_Z = 4;
export const CENSER_Z = 9;
/** The gate's opening is this wide (metres) and its back is this far past the route end; the doors stand open beside it. */
export const GATE_OPENING = 3.7;
export const GATE_BACK_Z = 5;
/** Where the runner stops to bow, this far in front of the censer. */
export const BOW_GAP = 1.5;
/** Top of the sand in the censer, where the sticks stand. */
export const SAND_Y = 0.92;
/** The stick models: how far the foot is below the grip (the origin) and the tip above it, metres. */
export const STICK_FOOT = 0.12;
export const STICK_TIP = 0.4;
/** Brightness of the stick tips; above 1 passes the bloom threshold. */
export const STICK_TIP_GLOW = 3;

// Incense smoke over the censer. The loop repeats every INCENSE_PUFFS * INCENSE_EVERY_S.
export const INCENSE_PUFFS = 20;
export const INCENSE_EVERY_S = 0.16;
export const INCENSE_LIFE_S = 2.4;
export const INCENSE_RISE_SPEED = 0.6; // m/s
export const INCENSE_SWAY = 0.1; // sideways drift, per second of age
export const INCENSE_SIZE = 0.18;
export const INCENSE_GROWTH = 0.3; // size gained per second
export const INCENSE_OPACITY = 0.6; // at its thickest

// Ending timeline, seconds since arrival.
export const WALK_S = 2;
export const BOW_S = 0.7; // one bow, three of them; the length of the bow clip
export const BOW_COUNT = 3;
export const PLACE_AT_S = WALK_S + BOW_COUNT * BOW_S;
export const PLACE_S = 0.6; // from the start of placing until the sticks stand in the sand
export const SMOKE_AT_S = PLACE_AT_S + PLACE_S;
export const ENDING_S = 5.8;
/** How long the 签筒 shakes before the card drops. */
export const SHAKE_S = 1.2;
/** Time from a fall to the result screen, so the fall can be seen, seconds. */
export const FALL_DELAY_S = 1.2;
/** A tap this soon after arriving does not skip the ending (it was meant for the run), seconds. */
export const SKIP_GUARD_S = 0.5;

// The sticks and the camera in the ending.
export const STICK_SPACING = 0.17;
export const STICK_ARC = 0.45; // lift on the way into the censer
export const STICK_SINK = 0.06; // depth into the sand
/** Where the camera ends up: world x, height, and distance in front of the censer. */
export const ENDING_CAMERA_X = 3.2;
export const ENDING_CAMERA_Y = 2.3;
export const ENDING_CAMERA_BACK = 2.8;
export const ENDING_LOOK_HEIGHT = 1.1;
export const ENDING_LOOK_BACK = 0.7; // in front of the censer
/** The camera moves sideways to its end spot only once it is this far (metres) past the gate's back, and takes this long, seconds. */
export const ENDING_GATE_CLEAR = 0.4;
export const ENDING_SIDE_S = 1.2;

// --- Actors ---

/** Flashes per second while invulnerable. */
export const INVULNERABLE_FLASH_HZ = 5;
/** The characters face +Z; turned this much they face the runner coming towards them. */
export const STREET_FACING_YAW = Math.PI;
/**
 * Street characters in the scene at once, per drawn look: the most seen in any window of
 * CROWD_DRAW_AHEAD_M ahead and LIVE_BEHIND_M behind on 3000 routes (6 and 2 for the children, 2 for
 * each adult, 4 for each pair, 4 for each stall) plus two. A stall is named by its cart and its
 * hawker. An obstacle that finds its pool full is left out.
 */
export const CROWD_POOL = {
  child_a: 8,
  child_b: 4,
  crowd_a: 4,
  crowd_b: 4,
  crowd_c: 4,
  parent_child_a: 6,
  parent_child_b: 6,
  parent_child_c: 6,
  stall_baozi_a: 6,
  stall_baozi_b: 6,
  stall_baozi_c: 6,
  stall_noodle_a: 6,
  stall_noodle_b: 6,
  stall_noodle_c: 6,
} as const;
/** Dancers in the scene at once: the most seen in any window of CROWD_DRAW_AHEAD_M ahead and LIVE_BEHIND_M behind on 3000 routes (5) plus two. */
export const DANCER_POOL = 7;
/** The share of the `child` obstacles that are drawn as one of the three adults. */
export const CROWD_ADULT_SHARE = 0.5;
/** Added to the obstacle id for each one's look, as a share of the range (sqrt 2 - 1: neighbours differ). */
export const LOOK_STEP = 0.4142135624;
/** Characters further ahead than this are lost in the fog (FOG_FAR plus the camera's distance), metres. */
export const CROWD_DRAW_AHEAD_M = 70;
/** Added to the obstacle id for each one's start point in its clip, as a share of the clip (the golden ratio). */
export const CLIP_OFFSET_STEP = 0.6180339887;
/** The hawker stands this far behind the cart's middle (past the handles), metres. */
export const HAWKER_Z = 0.78;
/** The hawker faces the runner too. */
export const STALL_HAWKER_YAW = Math.PI;
/** How fast a lion pair slides to its new lanes (per second); it has arrived well within a beat. */
export const LION_STEP_RATE = 18;
/** Lion pairs in the scene at once: the most seen in the draw window on 150 routes (2) plus two. */
export const LION_POOL = 4;
/** Firecracker strings in the scene at once: the most seen in the draw window on 3000 routes (10 lanes) plus six. */
export const FIRECRACKER_POOL = 16;
/** The lit end of a string (x, y, z from its middle on the ground), where the fuse spark sits, metres. */
export const FIRECRACKER_FUSE = { x: 0.63, y: 0.2, z: 0 } as const;
export const BUBBLE_WIDTH = 1.9;
export const BUBBLE_HEIGHT = 0.95;
export const BUBBLE_Y = 2.1;

// --- Player model ---

/** Time to change from idle to running when the run starts, seconds. */
export const RUN_BLEND_S = 0.2;
/** Fade in and out of a lean (lean_L, lean_R), seconds. */
export const LEAN_IN_S = 0.12;
export const LEAN_OUT_S = 0.12;
/** Fade in and out of the shake after a hit (shake_off), seconds. */
export const HIT_IN_S = 0.05;
export const HIT_OUT_S = 0.15;
/** Time to fade from running to falling, seconds. */
export const FALL_BLEND_S = 0.1;
/** The fall clip ends with the body this far ahead of the model's origin, so he is drawn back, metres. */
export const FALL_SLIDE_M = 1.2;
export const FALL_SLIDE_S = 0.3; // time the slide back takes, seconds
/**
 * Largest share (0 to 1) a clip with only some bones can take over from the running pose.
 * Below 1, because three.js needs a bone's weights to add up to at least 1.
 */
export const OVERLAY_MAX_SHARE = 0.999;
/** Playback speed of the run clip on the walk to the censer; 1 is the speed of a run. */
export const WALK_CLIP_RATE = 0.6;
/** The end of the walk blends into the first pose of the bow over this long, seconds. */
export const WALK_BLEND_S = 0.25;
/** The sticks leave the hand this long after place_sticks starts, seconds; before PLACE_S. */
export const PLACE_RELEASE_S = 0.25;

// --- Effects ---

export const FLASH_S = 0.18; // bright part of the blast
export const FLASH_RADIUS = 0.2; // at the start
export const FLASH_GROWTH = 0.35; // added over FLASH_S
export const FLASH_Y = 0.4;
export const FLASH_OPACITY = 0.45;
export const FLASH_GLOW = 2;
export const CRACKLE_S = 0.08; // time between small bursts while a firecracker blasts
export const SMOKE_S = 0.9; // how long a burnt firecracker keeps puffing
// Smoke starts with the blast: by the time the blast ends the player has gone past.
export const BLAST_PUFFS = 6; // per lane, at once
export const BLAST_SPARKS = 30; // per lane, at once
export const BLAST_PAPER = 30;
export const CRACKLE_SPARKS = 6; // per lane, every CRACKLE_S
export const CRACKLE_PAPER = 2;
/** Playback speed of the firecracker's sparks and paper; above 1 is quicker. */
export const BLAST_FX_SPEED = 1.3;
export const SMOKE_PUFF_LIFE_S = 0.9;
export const SMOKE_PUFF_SIZE = 0.25;
export const SMOKE_PUFF_SPREAD = 0.15; // m either side
export const SMOKE_PUFF_DRIFT = 0.1; // m/s either side
export const PUFF_OPACITY = 0.45;
// Dust under a lion's step.
export const DUST_PUFFS = 6; // per lane
export const DUST_PUFF_LIFE_S = 0.6;
export const DUST_PUFF_SIZE = 0.28;
export const DUST_PUFF_SPREAD = 0.45;
export const DUST_PUFF_DRIFT = 0.5;
// Particle motion: fall (m/s², negative rises), size at the end of life, spin.
export const SPARK_GRAVITY = 9;
export const SPARK_END_SCALE = 0.4;
export const SPARK_GLOW = 2.5; // above 1 passes the bloom threshold
export const PALE_SPARK_GLOW = 2;
export const PAPER_GRAVITY = 4;
export const PAPER_END_SCALE = 1;
export const PAPER_TUMBLE = 9;
export const PUFF_GRAVITY = -0.3;
export const PUFF_END_SCALE = 2.6;
