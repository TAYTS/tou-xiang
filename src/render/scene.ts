// Renderer, lights, fog and bloom.

import {
  Color,
  DirectionalLight,
  Fog,
  HalfFloatType,
  HemisphereLight,
  PCFShadowMap,
  Scene,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { FrameState, SimEvent } from '../sim/types';
import { createActors } from './actors';
import type { Assets, LateAssets, TempleAssets } from './assets';
import { createChaseCamera } from './camera';
import {
  BLOOM_RADIUS,
  BLOOM_STRENGTH,
  BLOOM_THRESHOLD,
  FOG_FAR,
  FOG_NEAR,
  MAX_PIXEL_RATIO,
  SHADOW_MAP_SIZE,
  SKY_COLOR,
} from './config';
import { createDebugOverlay } from './debugOverlay';
import { createEnding } from './ending';
import { createFx } from './fx';
import { PLACEHOLDER } from './palette';
import { createPlayer } from './player';
import { createStreet } from './street';
import { createTemple } from './temple';

export interface GameScene {
  resize(width: number, height: number, devicePixelRatio: number): void;
  /** Call after every sim step, as events last one step. */
  handle(events: readonly SimEvent[], state: FrameState): void;
  /**
   * `playerX` and `z` are the player's position, smoothed between sim steps;
   * `dt` is the frame time in seconds; `endingT` is seconds since the run ended.
   */
  render(state: FrameState, playerX: number, z: number, dt: number, endingT: number): void;
  /** Call when a new run starts. */
  reset(): void;
  /** Adds the dancers and the lions once their models have loaded; until then they are not drawn. */
  attachLate(assets: LateAssets): void;
  /** Adds the temple once its models have loaded; until then the route ends in nothing. */
  attachTemple(assets: TempleAssets): void;
}

export function createGameScene(canvas: HTMLCanvasElement, assets: Assets): GameScene {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(SKY_COLOR);
  scene.fog = new Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);

  scene.add(new HemisphereLight(PLACEHOLDER.sky_light, PLACEHOLDER.ground_light, 1.6));

  // The only shadow-casting light. It travels with the player.
  const sun = new DirectionalLight(PLACEHOLDER.sun_warm, 1.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const street = createStreet({
    chunk: assets.streetChunk,
    houses: assets.shophouse,
    lanternRed: assets.lanternRed,
    lanternYuanbao: assets.lanternYuanbao,
    stool: assets.stool,
    table: assets.tableRound,
  });
  scene.add(street.group);

  const actors = createActors(assets);
  scene.add(actors.group);

  const fx = createFx();
  scene.add(fx.group);

  const player = createPlayer(assets.player.scene, assets.player.animations, assets.sticks.scene);
  scene.add(player.root);

  const temple = createTemple(assets.sticks.scene);
  scene.add(temple.group);
  const ending = createEnding(temple);

  const chase = createChaseCamera();

  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, chase.camera));
  const debug = createDebugOverlay(renderer);
  if (debug) composer.addPass(debug.scenePass);
  composer.addPass(
    new UnrealBloomPass(new Vector2(1, 1), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD),
  );
  composer.addPass(new OutputPass());

  return {
    resize(width, height, devicePixelRatio) {
      const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      // Smooth edges on low-density screens only; dense screens do not need the cost.
      const samples = ratio < 2 ? 4 : 0;
      for (const buffer of [composer.renderTarget1, composer.renderTarget2]) {
        if (buffer.samples !== samples) {
          buffer.samples = samples;
          buffer.dispose(); // rebuilt with the new sample count on next use
        }
      }
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      chase.resize(width / height);
    },
    handle(events, state) {
      fx.handle(events, state.obstacles);
      actors.handle(events);
      player.handle(events);
    },
    attachLate(late) {
      actors.attach(late);
    },
    attachTemple(templeAssets) {
      temple.attach({ gate: templeAssets.gate, censer: templeAssets.censer });
    },
    reset() {
      actors.reset();
      player.reset();
      fx.reset();
      street.reset();
      chase.reset();
    },
    render(state, playerX, z, dt, endingT) {
      const arrived = state.player.status === 'arrived';
      temple.group.position.z = state.routeLength;
      actors.update(state, dt);
      fx.update(state, dt);
      // Shadows stay with the runner, also on the walk to the censer.
      const sunZ = arrived ? state.routeLength : z;
      sun.position.set(-6, 14, sunZ + 2);
      sun.target.position.set(0, 0, sunZ + 10);
      street.update(z, state.routeLength);
      chase.update(playerX, z, dt);
      if (arrived) {
        ending.apply(
          endingT,
          state.player.sticks,
          playerX,
          z,
          state.routeLength,
          player,
          chase.camera,
          chase.look,
        );
      } else {
        player.update(state, playerX, z, dt, endingT);
        for (let i = 0; i < temple.sticks.length; i++) temple.sticks[i]!.visible = false;
      }
      temple.updateSmoke(arrived ? endingT : -1);
      debug?.begin();
      composer.render(dt);
      debug?.end(dt);
    },
  };
}
