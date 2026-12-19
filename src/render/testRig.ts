// Stand-ins for the loaded models, for tests: the same bone and clip names as the .glb files,
// but each clip only moves a few marker values, so a test can read which clips are playing.

import {
  AnimationClip,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  VectorKeyframeTrack,
  type Vector3,
} from 'three';

const BONES = [
  'root',
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'upper_arm_L',
  'lower_arm_L',
  'hand_L',
  'upper_arm_R',
  'lower_arm_R',
  'hand_R',
  'upper_leg_L',
  'lower_leg_L',
  'foot_L',
  'upper_leg_R',
  'lower_leg_R',
  'foot_R',
] as const;

type Vec = readonly [number, number, number];

/**
 * A clip that holds each named bone's position at the given value. A bone in `dip` is 0 at the
 * start and the end of the clip and has its value only in the middle.
 */
function clip(
  name: string,
  duration: number,
  tracks: Readonly<Record<string, Vec>>,
  dip = '',
): AnimationClip {
  const list = Object.entries(tracks).map(([bone, v]) => {
    const ends = bone === dip ? [0, 0, 0] : v;
    return new VectorKeyframeTrack(
      `${bone}.position`,
      [0, duration / 2, duration],
      [...ends, ...v, ...ends],
    );
  });
  return new AnimationClip(name, duration, list);
}

export interface Rig {
  readonly model: Group;
  readonly clips: readonly AnimationClip[];
  /** The three sticks, as the joss sticks model has them. */
  readonly sticks: Group;
  /** Position of the named node of the model. */
  at(name: string): Vector3;
}

/**
 * Markers, all in bone positions: `chest.x` goes to 1 in the middle of lean_L and -1 in lean_R; `spine.x` to 5 in
 * the middle of shake_off; `head.x` is 2 in idle and 0 in run; `hips.y` is -1 in fall; `neck.y` rises to 1 in the middle of bow; `neck.z` is
 * 1 in the middle of place_sticks. Every clip but celebrate also moves
 * `upper_leg_L`: to 3, and to 99 in lean_L, lean_R and shake_off, which also move `hips.y` to 7;
 * those tracks are to be trimmed away, so a test sees them only if they were not.
 */
export function createRig(): Rig {
  const model = new Group();
  for (const name of BONES) {
    const node = new Object3D();
    node.name = name;
    model.add(node);
  }
  const socket = new Object3D();
  socket.name = 'socket_hand_R';
  model.getObjectByName('hand_R')!.add(socket);
  model.add(
    Object.assign(new Mesh(new BoxGeometry(), new MeshBasicMaterial()), { name: 'player_mesh' }),
  );

  const leg = { upper_leg_L: [3, 0, 0] } as const;
  const wrongLeg = { upper_leg_L: [99, 0, 0] } as const; // must be trimmed away
  const clips = [
    clip('idle', 2, { head: [2, 0, 0], ...leg }),
    clip('run', 0.5333333, { spine: [0, 0, 0], ...leg }),
    clip('lean_L', 0.4, { chest: [1, 0, 0], hips: [0, 7, 0], ...wrongLeg }, 'chest'),
    clip('lean_R', 0.4, { chest: [-1, 0, 0], hips: [0, 7, 0], ...wrongLeg }, 'chest'),
    clip('shake_off', 1, { spine: [5, 0, 0], hips: [0, 7, 0], ...wrongLeg }, 'spine'),
    clip('fall', 1.2, { hips: [0, -1, 0], ...leg }),
    clip('bow', 0.7, { neck: [0, 1, 0], ...leg }, 'neck'),
    clip('place_sticks', 0.8, { neck: [0, 0, 1], ...leg }, 'neck'),
    clip('celebrate', 1.5, { spine: [0, 0, 0] }),
  ];

  const sticks = new Group();
  for (const n of [1, 2, 3]) {
    const stick = new Group();
    stick.name = `stick_${n}`;
    const shaft = new Mesh(new BoxGeometry(0.02, 0.5, 0.02), new MeshBasicMaterial());
    const tip = new Mesh(new BoxGeometry(0.03, 0.04, 0.03), new MeshBasicMaterial());
    tip.material.name = 'ember';
    stick.add(shaft, tip);
    sticks.add(stick);
  }

  return { model, clips, sticks, at: (name) => model.getObjectByName(name)!.position };
}

/**
 * A stand-in for a street character or a stall: a group named `name` with a `marker` node whose
 * x position follows the clip's own time (0 at the start, `duration` at the end), so a test can
 * read where in its clip a copy is. `clipName` is empty for a model without a clip.
 */
export function createPropModel(name: string, clipName = '', duration = 2) {
  const scene = new Group();
  scene.name = name;
  const marker = new Object3D();
  marker.name = 'marker';
  scene.add(marker);
  const cube = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  cube.name = `${name}_mesh`;
  scene.add(cube);
  const animations = clipName
    ? [
        new AnimationClip(clipName, duration, [
          new VectorKeyframeTrack('marker.position', [0, duration], [0, 0, 0, duration, 0, 0]),
        ]),
      ]
    : [];
  return { scene, animations };
}

/**
 * A stand-in for the dancer: a group named `dancer` with a `marker` node. Whichever clip plays
 * sets the marker to (its own time, its number, 0), the number being its place in the list idle,
 * shout, slide_L, slide_R, recover_L, recover_R (1 to 6), so a test reads which clip it is and
 * where in it. The durations are those of the model.
 */
export function createDancerModel() {
  const scene = new Group();
  scene.name = 'dancer';
  const marker = new Object3D();
  marker.name = 'marker';
  scene.add(marker);
  scene.add(
    Object.assign(new Mesh(new BoxGeometry(), new MeshBasicMaterial()), { name: 'dancer_mesh' }),
  );
  const clips: readonly (readonly [string, number])[] = [
    ['idle', 2.4],
    ['shout', 0.6],
    ['slide_L', 0.267],
    ['slide_R', 0.267],
    ['recover_L', 0.5],
    ['recover_R', 0.5],
  ];
  const animations = clips.map(
    ([name, duration], i) =>
      new AnimationClip(name, duration, [
        new VectorKeyframeTrack(
          'marker.position',
          [0, duration],
          [0, i + 1, 0, duration, i + 1, 0],
        ),
      ]),
  );
  return { scene, animations };
}

/**
 * A stand-in for the lion pair: a group with `lion_a` at +0.7 and `lion_b` at -0.7 (as in the
 * model) and a `marker` node. Whichever clip plays sets the marker to (its own time, its number,
 * 0), the number being its place in the list idle, step_L, step_R, head_shake (1 to 4).
 */
export function createLionModel() {
  const scene = new Group();
  scene.name = 'lions';
  const marker = new Object3D();
  marker.name = 'marker';
  scene.add(marker);
  for (const [name, x] of [
    ['lion_a', 0.7],
    ['lion_b', -0.7],
  ] as const) {
    const lion = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    lion.name = name;
    lion.position.x = x;
    scene.add(lion);
  }
  const clips: readonly (readonly [string, number])[] = [
    ['idle', 2.4],
    ['step_L', 0.6],
    ['step_R', 0.6],
    ['head_shake', 0.6],
  ];
  const animations = clips.map(
    ([name, duration], i) =>
      new AnimationClip(name, duration, [
        new VectorKeyframeTrack(
          'marker.position',
          [0, duration],
          [0, i + 1, 0, duration, i + 1, 0],
        ),
      ]),
  );
  return { scene, animations };
}

/**
 * Stand-ins for the temple models: the gate scene has the meshes `temple_gate` (a forecourt
 * slab, z 0 to 16) and `lanterns`, the censer is a drum with its sand top at `sandY`.
 */
export function createTempleModels(sandY: number) {
  const gate = new Group();
  const slab = new Mesh(
    new BoxGeometry(18, 0.1, 16).translate(0, -0.05, 8),
    new MeshStandardMaterial(),
  );
  slab.name = 'temple_gate';
  const lanterns = new Mesh(
    new BoxGeometry(0.4, 0.5, 0.4).translate(3, 3.5, 3),
    new MeshStandardMaterial(),
  );
  lanterns.name = 'lanterns';
  gate.add(slab, lanterns);
  const censer = new Group();
  const drum = new Mesh(
    new BoxGeometry(1.4, sandY, 1.4).translate(0, sandY / 2, 0),
    new MeshStandardMaterial(),
  );
  drum.name = 'censer';
  censer.add(drum);
  return { gate: { scene: gate }, censer: { scene: censer }, lanterns };
}
