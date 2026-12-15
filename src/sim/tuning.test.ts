import { expect, test } from 'vitest';
import {
  DANCER_CLEAR_M,
  DANCER_WARN_S,
  FIRECRACKER_BLAST_S,
  FIRECRACKER_LEAD_S,
  FIRECRACKER_WARN_S,
  HIT_DEPTH_M,
  LANE_CHANGE_S,
  LION_EVERY,
  LION_LOCK_S,
  LION_START_S,
  LIVE_AHEAD_M,
  MAX_STICKS,
  ROUTE_PLAN,
  SPEED_RAMP_S,
  START_SPEED,
  TOP_SPEED,
} from './tuning';

test('the runner starts moving and never slows down', () => {
  expect(START_SPEED).toBeGreaterThan(0);
  expect(START_SPEED).toBeLessThanOrEqual(TOP_SPEED);
  expect(SPEED_RAMP_S).toBeGreaterThan(0);
});

test('warnings are never shorter than the fairness minimums', () => {
  expect(FIRECRACKER_WARN_S).toBeGreaterThanOrEqual(0.8);
  expect(DANCER_WARN_S).toBeGreaterThanOrEqual(0.6);
});

test('the firecracker blast is still going when the runner arrives', () => {
  expect(FIRECRACKER_LEAD_S).toBeGreaterThan(0);
  expect(FIRECRACKER_LEAD_S).toBeLessThan(FIRECRACKER_BLAST_S);
});

test('the dancer finishes sliding before its hit zone begins', () => {
  expect(DANCER_CLEAR_M).toBeGreaterThan(HIT_DEPTH_M.dancer / 2);
});

test('the lion locks in after it starts to sway, leaving time to change lane', () => {
  expect(LION_LOCK_S).toBeLessThan(LION_START_S);
  expect(LION_LOCK_S).toBeGreaterThan(LANE_CHANGE_S);
});

test('lions are loaded before they start to sway, even at top speed', () => {
  expect(LIVE_AHEAD_M).toBeGreaterThanOrEqual(TOP_SPEED * LION_START_S);
});

test('the HUD, the fortunes and the sticks type are made for 3 sticks', () => {
  expect(MAX_STICKS).toBe(3);
});

test('a lion every LION_EVERY pieces is a whole number of pieces', () => {
  expect(Number.isInteger(LION_EVERY)).toBe(true);
  expect(LION_EVERY).toBeGreaterThanOrEqual(1);
});

test('every route section has a whole, positive number of pieces', () => {
  for (const [section, count] of ROUTE_PLAN) {
    expect(Number.isInteger(count), section).toBe(true);
    expect(count, section).toBeGreaterThan(0);
  }
});
