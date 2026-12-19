import { describe, expect, it } from 'vitest';
import { createEndingRun, parseEndFlag, type Sticks } from './devEnding';
import { STEP_DT } from './sim/types';

describe('parseEndFlag', () => {
  it('reads the flag', () => {
    expect(parseEndFlag('')).toBeNull();
    expect(parseEndFlag('?x=1')).toBeNull();
    expect(parseEndFlag('?end')).toBe(3);
    expect(parseEndFlag('?end=')).toBe(3);
    expect(parseEndFlag('?end=0')).toBe(0);
    expect(parseEndFlag('?end=2')).toBe(2);
    expect(parseEndFlag('?end=9')).toBeNull();
  });
});

describe('createEndingRun', () => {
  for (const sticks of [3, 2, 1] as const) {
    it(`leaves ${sticks} sticks before the temple, then arrives with them`, () => {
      const { sim, input } = createEndingRun(sticks, 1)!;
      const { state } = sim;
      expect(state.player.sticks).toBe(sticks);
      expect(state.player.status).not.toBe('arrived');
      expect(state.routeLength - state.distance).toBeGreaterThan(30);
      expect(state.routeLength - state.distance).toBeLessThan(70);
      for (let i = 0; i < 20 / STEP_DT && state.player.status !== 'arrived'; i++) {
        sim.step(input(state), STEP_DT);
      }
      expect(state.player.status).toBe('arrived');
      expect(state.player.sticks).toBe(sticks);
    });
  }

  it('with 0 sticks it stops with one left and then falls', () => {
    const { sim, input } = createEndingRun(0, 1)!;
    const { state } = sim;
    expect(state.player.sticks).toBe(1);
    for (let i = 0; i < 20 / STEP_DT && state.player.status !== 'fallen'; i++) {
      sim.step(input(state), STEP_DT);
    }
    expect(state.player.status).toBe('fallen');
    expect(state.distance).toBeLessThan(state.routeLength);
  });

  it('always finds a street, the same one every time', () => {
    for (const sticks of [0, 1, 2, 3] as Sticks[]) {
      const a = createEndingRun(sticks, 5);
      const b = createEndingRun(sticks, 9);
      expect(a).not.toBeNull();
      expect(b!.sim.state.distance).toBe(a!.sim.state.distance);
      expect(b!.sim.state.player.sticks).toBe(a!.sim.state.player.sticks);
    }
  });
});
