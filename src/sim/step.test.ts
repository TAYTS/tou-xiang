import { describe, expect, test } from 'vitest';
import { createSim } from './step';
import { crash, dodge, play } from './testBot';
import { SPEED_RAMP_S, START_SPEED, TOP_SPEED } from './tuning';
import { STEP_DT, type SimEvent } from './types';

const types = (log: SimEvent[]) => log.map((e) => e.type);
const HAZARD_EVENTS: readonly string[] = ['fuse_lit', 'blast', 'lion_step'];

test('speed ramps evenly from START_SPEED to TOP_SPEED over SPEED_RAMP_S', () => {
  const sim = createSim(1, 1);
  expect(sim.state.speed).toBe(START_SPEED);
  const runTo = (time: number) => {
    while (sim.state.time < time) sim.step(dodge(sim.state), STEP_DT);
    return sim.state.speed;
  };
  expect(runTo(SPEED_RAMP_S / 2)).toBeCloseTo((START_SPEED + TOP_SPEED) / 2, 1);
  expect(runTo(SPEED_RAMP_S - 1)).toBeLessThan(TOP_SPEED);
  expect(runTo(SPEED_RAMP_S + 0.1)).toBe(TOP_SPEED);
  expect(runTo(SPEED_RAMP_S + 15)).toBe(TOP_SPEED);
});

test('a scripted run reaches the temple with all sticks, in 90-120 s', () => {
  for (let seed = 0; seed < 100; seed++) {
    const sim = createSim(seed, seed);
    const log = play(sim, dodge);
    expect(sim.state.player.status, `seed ${seed}`).toBe('arrived');
    const outcome = log.filter((e) => !HAZARD_EVENTS.includes(e.type));
    expect(types(outcome), `seed ${seed}`).toEqual(['reach_temple', 'fortune_draw']);
    expect(outcome[1]).toMatchObject({ tier: 3 });
    expect(sim.state.distance).toBe(sim.state.routeLength);
    expect(sim.state.time).toBeGreaterThanOrEqual(90);
    expect(sim.state.time).toBeLessThanOrEqual(120);
  }
});

describe('hits', () => {
  test('three hits end a run, with events in the right order', () => {
    const sim = createSim(3, 9);
    const log = play(sim, crash).filter((e) => !HAZARD_EVENTS.includes(e.type));
    expect(sim.state.player).toMatchObject({ status: 'fallen', sticks: 0 });
    expect(types(log)).toEqual([
      'stick_snap',
      'banner',
      'stick_snap',
      'banner',
      'stick_snap',
      'fall',
      'fortune_draw',
    ]);
    for (const i of [0, 2]) {
      const snap = log[i]!;
      expect(log[i + 1]).toEqual({ type: 'banner', key: snap.type === 'stick_snap' && snap.by });
    }
    expect(log[6]).toMatchObject({ type: 'fortune_draw', tier: 0 });
  });

  test.each(['child', 'parent_child', 'stall'] as const)(
    'a first hit on a %s shows its proverb',
    (kind) => {
      // Dodges everything but this kind, which it does not see.
      const log = play(createSim(1, 1), (state) =>
        dodge({ ...state, obstacles: state.obstacles.filter((o) => o.kind !== kind) }),
      );
      const first = log.findIndex((e) => e.type === 'stick_snap');
      expect(log[first]).toMatchObject({ by: kind, sticksLeft: 2 });
      expect(log[first + 1]).toEqual({ type: 'banner', key: kind });
    },
  );

  test('nothing moves after the fall', () => {
    const sim = createSim(3, 9);
    play(sim, crash);
    const { time, distance } = sim.state;
    sim.step('left', STEP_DT);
    expect([sim.state.time, sim.state.distance, sim.state.prevDistance, sim.state.speed]).toEqual([
      time,
      distance,
      distance,
      0,
    ]);
    expect(sim.events).toEqual([]);
  });
});

test('same seeds and inputs give the same run', () => {
  const run = () => {
    const sim = createSim(77, 5);
    const log = play(sim, crash);
    return { log, time: sim.state.time, distance: sim.state.distance };
  };
  expect(run()).toEqual(run());
});

test('the fortune seed changes the pick, not the street', () => {
  const pickOf = (fortuneSeed: number) => {
    const sim = createSim(4, fortuneSeed);
    const draw = play(sim, dodge).at(-1);
    if (draw?.type !== 'fortune_draw') throw new Error('no fortune_draw');
    return { pick: draw.pick, distance: sim.state.distance };
  };
  const picks = new Set<number>();
  const distances = new Set<number>();
  for (let fortuneSeed = 0; fortuneSeed < 30; fortuneSeed++) {
    const { pick, distance } = pickOf(fortuneSeed);
    expect(pick).toBeGreaterThanOrEqual(0);
    expect(pick).toBeLessThan(1);
    expect(pickOf(fortuneSeed).pick).toBe(pick);
    picks.add(pick);
    distances.add(distance);
  }
  expect(picks.size).toBe(30);
  expect(distances.size).toBe(1);
});
