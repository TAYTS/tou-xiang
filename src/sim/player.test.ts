import { expect, test } from 'vitest';
import { createPlayer, hitPlayer, stepPlayer } from './player';
import { STEP_DT, type Input } from './types';

function run(player: ReturnType<typeof createPlayer>, steps: number, input: Input = null): void {
  for (let i = 0; i < steps; i++) stepPlayer(player, i === 0 ? input : null, STEP_DT);
}

test('the collision lane switches when the change starts; the tween takes 0.2 s', () => {
  const p = createPlayer();
  run(p, 1, 'left');
  expect([p.lane, p.fromLane]).toEqual([0, 1]);
  run(p, 22);
  expect(p.laneT).toBeLessThan(1);
  run(p, 1);
  expect(p.laneT).toBe(1);
});

test('one change is queued, latest input wins, edges are ignored', () => {
  const p = createPlayer();
  run(p, 1, 'left');
  run(p, 1, 'left');
  run(p, 1, 'right');
  run(p, 60);
  expect(p.lane).toBe(1);
  run(p, 30, 'right');
  run(p, 30, 'right');
  expect([p.lane, p.laneT]).toEqual([2, 1]);
});

test('a hit costs a stick and gives 1.5 s of invulnerability', () => {
  const p = createPlayer();
  hitPlayer(p);
  expect([p.sticks, p.status, p.invulnerableLeft]).toEqual([2, 'invulnerable', 1.5]);
  hitPlayer(p);
  expect(p.sticks).toBe(2);
  run(p, 179);
  expect(p.status).toBe('invulnerable');
  run(p, 1);
  expect([p.status, p.invulnerableLeft]).toEqual(['running', 0]);
});

test('the last stick is a fall', () => {
  const p = createPlayer();
  for (let i = 0; i < 3; i++) {
    hitPlayer(p);
    run(p, 200);
  }
  expect([p.sticks, p.status]).toEqual([0, 'fallen']);
});
