import { expect, test } from 'vitest';
import { LIVE_AHEAD_M } from '../sim/tuning';
import {
  CAMERA_MAX_VFOV,
  CAMERA_MIN_VFOV,
  ENDING_S,
  FOG_FAR,
  FOG_NEAR,
  ROAD_HALF_WIDTH,
  SKIP_GUARD_S,
  WALL_X,
  laneX,
} from './config';

test('obstacles appear inside the fog, not popping in', () => {
  expect(LIVE_AHEAD_M).toBeGreaterThanOrEqual(FOG_FAR);
});

test('the fog starts before it is fully thick', () => {
  expect(FOG_NEAR).toBeLessThan(FOG_FAR);
});

test('the outer lanes fit on the road, and the road is narrower than the walls', () => {
  expect(Math.abs(laneX(0))).toBeLessThan(ROAD_HALF_WIDTH);
  expect(Math.abs(laneX(2))).toBeLessThan(ROAD_HALF_WIDTH);
  expect(ROAD_HALF_WIDTH).toBeLessThan(WALL_X);
});

test('the camera view angle range is not upside down', () => {
  expect(CAMERA_MIN_VFOV).toBeLessThanOrEqual(CAMERA_MAX_VFOV);
});

test('a tap meant for the run ends before the ending does, so a later tap can skip it', () => {
  expect(SKIP_GUARD_S).toBeLessThan(ENDING_S);
});
