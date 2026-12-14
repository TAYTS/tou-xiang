import { describe, expect, test } from 'vitest';
import { findUnfair } from './fairness';
import { createObstacles, findHit, type Obstacle } from './obstacles';
import { createSim } from './step';
import { dodge, play } from './testBot';
import { CHUNKS, START_CHUNK, type Placement } from './chunks';
import type { RoutePlacement } from './track';
import {
  FIRECRACKER_BLAST_S,
  FIRECRACKER_LEAD_S,
  HIT_DEPTH_M,
  LION_LOCK_S,
  LION_START_S,
  SLIDE_S,
} from './tuning';
import { STEP_DT, type Lane, type ObstaclePhase, type SimEvent } from './types';

const DISTANCE = 100;
const MOVING = ['firecracker', 'dancer', 'lion'] as const;

interface Sample {
  t: number;
  gap: number;
  phase: ObstaclePhase;
  lanes: readonly Lane[];
  events: SimEvent[];
}

/** Runs at a constant speed towards one hazard at DISTANCE; one sample per step. */
function approach(placement: Placement, speed: number): { o: Obstacle; samples: Sample[] } {
  const obstacles = createObstacles([{ distance: DISTANCE, placement }]);
  const samples: Sample[] = [];
  let o: Obstacle | undefined;
  for (let i = 1; i * speed * STEP_DT <= DISTANCE + 20; i++) {
    const events: SimEvent[] = [];
    const player = i * speed * STEP_DT;
    obstacles.update(player, speed, STEP_DT, events);
    o ??= obstacles.live[0];
    if (!o) continue;
    samples.push({
      t: i * STEP_DT,
      gap: DISTANCE - player,
      phase: o.phase,
      lanes: o.lanes,
      events,
    });
  }
  return { o: o!, samples };
}

const first = (samples: Sample[], phase: ObstaclePhase) => samples.find((s) => s.phase === phase)!;
const hits = (o: Obstacle, lane: Lane) => findHit([o], lane, o.distance, o.distance) !== null;

describe.each([10, 15])('at %i m/s', (speed) => {
  test('firecracker: fuse for warnS, blast from before the arrival, then smoke', () => {
    const { samples } = approach({ kind: 'firecracker', at: 0, lanes: [0, 1], warnS: 0.8 }, speed);
    const fuse = first(samples, 'fuse');
    const blast = first(samples, 'blast');
    expect(fuse.gap).toBeCloseTo((0.8 + FIRECRACKER_LEAD_S) * speed, 0);
    expect(blast.t - fuse.t).toBeCloseTo(0.8, 2);
    expect(blast.gap).toBeCloseTo(FIRECRACKER_LEAD_S * speed, 0);
    expect(first(samples, 'smoke').t - blast.t).toBeCloseTo(FIRECRACKER_BLAST_S, 2);
    // Still blasting all the way through the hit zone, so the arrival is covered.
    const inZone = samples.filter((s) => Math.abs(s.gap) <= HIT_DEPTH_M.firecracker / 2);
    expect(inZone.length).toBeGreaterThan(0);
    expect(inZone.every((s) => s.phase === 'blast')).toBe(true);
    const events = samples.flatMap((s) => s.events.map((e) => e.type));
    expect(events).toEqual(['fuse_lit', 'blast']);
  });

  test('dancer: shout, slide over both lanes, done before the hit zone', () => {
    const { samples } = approach({ kind: 'dancer', at: 0, lane: 1, toLane: 0, warnS: 0.6 }, speed);
    const shout = first(samples, 'shout');
    const slide = first(samples, 'slide');
    const done = first(samples, 'done');
    expect(shout.lanes).toEqual([1]);
    expect(slide.t - shout.t).toBeCloseTo(0.6, 2);
    expect(slide.lanes).toEqual([0, 1]);
    expect(done.t - slide.t).toBeCloseTo(SLIDE_S, 2);
    expect(done.lanes).toEqual([0]);
    expect(done.gap).toBeGreaterThan(HIT_DEPTH_M.dancer / 2);
    expect(done.gap).toBeLessThan(1); // still about as the player arrives
  });

  test('lion: a beat every 0.6 s, then locks and stays', () => {
    const pattern = ['left', 'right', 'shake'] as const;
    const { o, samples } = approach(
      { kind: 'lion', at: 0, pattern: [...pattern], lock: 'left' },
      speed,
    );
    const sway = first(samples, 'sway');
    const locked = first(samples, 'locked');
    expect(sway.gap).toBeCloseTo(LION_START_S * speed, 0);
    expect(locked.gap).toBeCloseTo(LION_LOCK_S * speed, 0);

    const beats = samples.filter((s) => s.t < locked.t && s.events.length > 0);
    expect(beats.length).toBe(5); // 3 s of sway
    beats.forEach((s, i) => {
      expect(s.t - sway.t).toBeCloseTo(i * 0.6, 1);
      const step = pattern[i % 3]!;
      expect(s.events[0]).toMatchObject({ type: 'lion_step', step });
      expect(s.phase).toBe(step === 'shake' ? 'shake' : 'sway');
    });
    // Beat 5 is 'right', so locking on 'left' takes one more step.
    expect(beats[4]!.lanes).toEqual([1, 2]);
    expect(locked.events).toEqual([
      { type: 'lion_step', obstacleId: 0, lanes: [0, 1], step: 'left' },
    ]);
    expect(samples.filter((s) => s.t > locked.t).every((s) => s.events.length === 0)).toBe(true);
    expect(o.lanes).toEqual([0, 1]);
  });
});

test('a firecracker hurts only while it blasts', () => {
  const { o } = approach({ kind: 'firecracker', at: 0, lanes: [0, 1], warnS: 0.8 }, 10);
  for (const phase of ['idle', 'fuse', 'blast', 'smoke'] as const) {
    o.phase = phase;
    expect([hits(o, 0), hits(o, 1), hits(o, 2)], phase).toEqual(
      phase === 'blast' ? [true, true, false] : [false, false, false],
    );
  }
});

test.each(MOVING)('running into a %s costs a stick and shows its banner', (kind) => {
  const sim = createSim(1, 1);
  // Dodges everything but this hazard, which it does not see.
  const log = play(sim, (state) =>
    dodge({ ...state, obstacles: state.obstacles.filter((o) => o.kind !== kind) }),
  );
  const snaps = log.filter((e) => e.type === 'stick_snap');
  expect(snaps.length).toBeGreaterThanOrEqual(2);
  expect(snaps.every((e) => e.by === kind)).toBe(true);
  // The first hit too names the hazard; the last stick has no banner.
  const keys = log.flatMap((e) => (e.type === 'banner' ? [e.key] : []));
  expect(keys).toEqual(
    snaps.filter((e) => e.type === 'stick_snap' && e.sticksLeft > 0).map(() => kind),
  );
});

test('hazard chunk data keeps the hazard rules', () => {
  for (const kind of MOVING) {
    const section = kind === 'lion' ? 'temple' : kind;
    const withIt = CHUNKS[section].filter((c) => c.obstacles.some((p) => p.kind === kind));
    expect(withIt.length, kind).toBeGreaterThanOrEqual(3);
  }
  for (const p of Object.values(CHUNKS)
    .flat()
    .flatMap((c) => c.obstacles)) {
    if (p.kind === 'firecracker') {
      expect(p.warnS).toBeGreaterThanOrEqual(0.8);
      expect(Math.abs(p.lanes[0] - p.lanes[1])).toBe(1);
    } else if (p.kind === 'dancer') {
      expect(p.warnS).toBeGreaterThanOrEqual(0.6);
      expect(Math.abs(p.lane - p.toLane)).toBe(1);
    } else if (p.kind === 'lion') {
      expect(p.pattern[0]).not.toBe('shake');
    }
  }
});

test('every pair of chunks joins fairly', () => {
  const all = [START_CHUNK, ...Object.values(CHUNKS).flat()];
  for (const a of all) {
    for (const b of all) {
      const joined: RoutePlacement[] = [a, b].flatMap((c, i) =>
        c.obstacles.map((placement) => ({ distance: i * 20 + placement.at, placement })),
      );
      joined.sort((x, y) => x.distance - y.distance);
      expect(findUnfair(joined), `${a.id} + ${b.id}`).toBeNull();
    }
  }
});

test('a bot that reacts to the warnings is never hit, over 500 seeds', () => {
  const hit: string[] = [];
  const met = { fuse_lit: 0, blast: 0, lion_step: 0 };
  for (let seed = 0; seed < 500; seed++) {
    const sim = createSim(seed, seed);
    for (const e of play(sim, dodge)) {
      if (e.type === 'stick_snap') hit.push(`seed ${seed}: ${e.by} #${e.obstacleId}`);
      else if (e.type in met) met[e.type as keyof typeof met]++;
    }
    if (sim.state.player.status !== 'arrived') hit.push(`seed ${seed}: did not arrive`);
  }
  expect(hit).toEqual([]);
  expect(Math.min(...Object.values(met))).toBeGreaterThan(500);
}, 120_000);
