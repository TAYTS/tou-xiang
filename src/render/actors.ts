// The actors: the dancer's speech bubble; the street characters, the dancers, the lions and the
// firecrackers are models. Reads sim state only.

import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';
import type { FrameState, SimEvent } from '../sim/types';
import { BUBBLE_HEIGHT, BUBBLE_WIDTH, BUBBLE_Y } from './config';
import { createCrowd, type CrowdModels, type Model } from './crowd';
import { createDancers, dancerX } from './dancer';
import { createLions } from './lions';
import { createFirecrackers } from './firecrackers';
import { css, PALETTE, PLACEHOLDER } from './palette';

const BUBBLES = 4;

/** The models of the dancer and the lion pair, which load after the title. */
export interface LateActorModels {
  readonly dancer: Model;
  readonly lion: Model;
}

export interface ActorModels extends CrowdModels {
  /** The string of firecrackers, one mesh. */
  readonly firecracker: Model;
}

/** "闪身步!" with an arrow pointing the way of the slide; `dir` -1 is screen left. */
function bubbleTexture(dir: -1 | 1): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = css(PLACEHOLDER.bubble_paper);
  g.strokeStyle = css(PALETTE.deep_red);
  g.lineWidth = 12;
  g.beginPath();
  g.roundRect(8, 8, 496, 208, 40);
  g.fill();
  g.stroke();
  g.beginPath(); // tail
  g.moveTo(226, 213);
  g.lineTo(256, 250);
  g.lineTo(286, 213);
  g.fill();
  g.fillStyle = css(PALETTE.deep_red);
  g.font = '900 96px system-ui, "PingFang SC", "Noto Sans SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('闪身步!', 256, 74);
  // arrow
  g.translate(256, 164);
  g.scale(dir, 1);
  g.beginPath();
  g.moveTo(-120, -18);
  g.lineTo(40, -18);
  g.lineTo(40, -44);
  g.lineTo(130, 0);
  g.lineTo(40, 44);
  g.lineTo(40, 18);
  g.lineTo(-120, 18);
  g.closePath();
  g.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

interface Actors {
  readonly group: Group;
  /** Call after every sim step with its events. */
  handle(events: readonly SimEvent[]): void;
  update(state: FrameState, dt: number): void;
  reset(): void;
  /** Adds the dancer and the lion pair once their models have loaded; until then they are not drawn. */
  attach(models: LateActorModels): void;
}

export function createActors(models: ActorModels): Actors {
  const group = new Group();
  const crowd = createCrowd(models);
  group.add(crowd.group);
  const dancers = createDancers();
  group.add(dancers.group);
  const lions = createLions();
  group.add(lions.group);
  const firecrackers = createFirecrackers(models.firecracker);
  group.add(firecrackers.group);
  const bubbleMaterials = ([-1, 1] as const).map(
    (dir) => new SpriteMaterial({ map: bubbleTexture(dir), depthTest: false, fog: false }),
  );
  const bubbles: Sprite[] = [];
  for (let i = 0; i < BUBBLES; i++) {
    const bubble = new Sprite(bubbleMaterials[0]);
    bubble.scale.set(BUBBLE_WIDTH, BUBBLE_HEIGHT, 1);
    bubble.renderOrder = 10;
    bubble.visible = false;
    bubbles.push(bubble);
    group.add(bubble);
  }

  return {
    group,
    handle(events) {
      lions.handle(events);
    },
    update(state, dt) {
      let bubbleCount = 0;
      const { obstacles } = state;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i]!;
        if (o.kind === 'dancer' && o.phase === 'shout' && bubbleCount < BUBBLES) {
          const bubble = bubbles[bubbleCount++]!;
          // Lane numbers grow towards screen right.
          bubble.material = bubbleMaterials[o.toLane! < o.lanes[0]! ? 0 : 1]!;
          bubble.position.set(dancerX(o), BUBBLE_Y, o.distance);
          bubble.visible = true;
        }
      }
      firecrackers.update(obstacles);
      crowd.update(obstacles, state.distance, dt);
      dancers.update(obstacles, state.distance);
      lions.update(obstacles, state.distance, state.time, dt);
      for (let i = bubbleCount; i < BUBBLES; i++) bubbles[i]!.visible = false;
    },
    reset() {
      lions.reset();
    },
    attach(late) {
      dancers.attach(late.dancer);
      lions.attach(late.lion);
    },
  };
}
