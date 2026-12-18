"""The 闪身步 street dancer: shouts, then slides one lane sideways. Clips: idle, shout, slide_L, slide_R, recover_L, recover_R.

The game moves the model 1.4 m during a slide; the clips stay in place.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from chibi import HEAD_CENTRE, HEAD_RADII, PALM, Character, Pose, seconds, show_clip  # noqa: E402
from common import OUT, VIEWS, setup_pictures, take_picture  # noqa: E402
from street import deliver, plant_feet, strip, through, wave, widest  # noqa: E402

DANCER = Character(
    "dancer",
    skin="skin_tan",
    hair_style="short",
    shirt="gold",
    trim="lantern_red",
    bottoms="deep_red",
    long_trousers=True,
    shoes="lantern_red",
    headband="lantern_red",
    sash="lantern_red",
    detail=0.72,
)

ELBOW = 3  # how far the elbows stand out to the sides while the hands swing low in front
LANE = 1.4  # metres the game moves the dancer during a slide


def leg(p, side, swing, knee, out=0.0, shin_out=0.0):
    """A leg with a flat foot. `out`: the thigh away from the body; `shin_out`: the shin away from the vertical."""
    s = 1 if side == "L" else -1
    p.leg(side, swing=swing, knee=knee, foot=swing - knee, out=out)
    p.turn(f"lower_leg_{side}", knee, (out - shin_out) * s)
    p.turn(f"foot_{side}", swing - knee, shin_out * s)


def idle(t):
    bounce, shift = wave(t, 2), wave(t)
    crouch = 0.5 + 0.5 * wave(t, 2, 0.25)
    p = Pose()
    p.turn("hips", 0, 5 * shift, 7 * wave(t, 1, 0.25))
    plant_feet(p, 5 * shift, 7 * wave(t, 1, 0.25))
    p.turn("spine", 3 + 2 * bounce, -4 * shift, -5 * wave(t, 1, 0.25))
    p.turn("chest", 2 + 2 * crouch, -2 * shift, -4 * wave(t, 1, 0.25))
    p.turn("head", -3 + 4 * bounce, 5 * shift, 6 * wave(t, 1, 0.5))
    for side, lift in (("L", max(0, shift)), ("R", max(0, -shift))):
        leg(p, side, swing=10 + 8 * crouch, knee=22 + 16 * crouch + 10 * lift)
    p.arm("L", swing=12 * wave(t, 1, 0.3), out=25 + 6 * bounce, elbow=34 + 10 * bounce)
    p.arm("R", swing=12 * wave(t, 1, 0.8), out=25 + 6 * bounce, elbow=34 + 10 * bounce)
    return p


def shout_peak(pulse=0.0):
    """Leaning back, one open hand thrown up beside the head, the other hand cupped beside the mouth."""
    p = Pose()
    p.turn("hips", -3)
    p.turn("spine", -7 + 2 * pulse)
    p.turn("chest", -9 + 3 * pulse)
    p.turn("head", -9 - 3 * pulse, 4 * pulse)
    for side in "LR":
        leg(p, side, swing=10, knee=22, out=9)
    p.reach("L", left=0.29, forward=0.14, up=0.68, elbow_out=1.2, elbow_back=0.0)  # cupped at the mouth, beside the face
    p.reach("R", left=-0.38, forward=0.0, up=0.80)  # thrown up and out
    p.up = 0.008 * pulse
    return p


def shout(t):
    stand = idle(0)  # starts and ends upright and relaxed
    if t < 0.4:
        return through(t, [(0, stand), (0.4, shout_peak())])
    if t < 0.72:
        return shout_peak(math.sin(2 * math.pi * 1.5 * (t - 0.4) / 0.32))
    return through(t, [(0.72, shout_peak()), (1, stand)])


def straddle(s, depth, swing, twist):
    """The wide split, both feet flat. `s` is +1 for a slide to the dancer's left, -1 for the right.

    depth 0..1: how far the legs have spread; swing 0..1: how far the arms have swung across the body;
    twist 0..1: waist twist, lean and head tilt.
    """
    p = Pose()
    lead, trail = ("L", "R") if s > 0 else ("R", "L")
    p.turn("hips", 5 * twist)
    p.left = 0.018 * s * depth
    p.turn("spine", 4 * twist, 9 * s * twist, 16 * s * twist)
    p.turn("chest", 3 * twist, 8 * s * twist, 20 * s * twist)
    p.turn("neck", 0, 8 * s * twist, 0)
    p.turn("head", -4 * twist, 16 * s * twist, -30 * s * twist)  # tilted hard, face kept towards the front
    # long straight legs in an inverted V, feet flat: the hips only drop as far as the spread needs
    leg(p, lead, swing=2 * depth, knee=6 * depth, out=50 * depth, shin_out=50 * depth)
    leg(p, trail, swing=1 * depth, knee=5 * depth, out=48 * depth, shin_out=48 * depth)
    # both hands low in front of the belly, brought forward first, then swung across together like a pendulum
    forward = 0.22 * min(1.0, swing * 6)
    centre = 0.05 * swing * s
    up = 0.43 - 0.02 * swing
    p.reach("L", left=centre + 0.11 - 0.02 * s, forward=forward + 0.01 * s, up=up, elbow_out=ELBOW, elbow_back=-1.5)
    p.reach("R", left=centre - 0.11 - 0.02 * s, forward=forward - 0.01 * s, up=up, elbow_out=ELBOW, elbow_back=-1.5)
    return p


def slide(s):
    def pose_at(t):
        stand = idle(0)
        if t <= 0.4:  # explodes out of standing
            k = t / 0.4
            return stand.mixed(straddle(s, 1.0, 0.55, 1.0), 1 - (1 - k) ** 3)
        return through(t, [(0.4, straddle(s, 1.0, 0.55, 1.0)), (1, straddle(s, 1.08, 1.0, 1.0))])

    return pose_at


def recover(s):
    def pose_at(t):
        end = straddle(s, 1.08, 1.0, 1.0)  # where its own slide ends
        hold = straddle(s, 1.08, 0.8, 0.9)
        half = straddle(s, 0.45, 0.2, 0.4)
        return through(t, [(0, end), (0.2, hold), (0.62, half), (1, idle(0))])

    return pose_at


CLIPS = {
    "idle": (seconds(2.4), idle),
    "shout": (seconds(0.6), shout),
    "slide_L": (seconds(0.25), slide(1)),
    "slide_R": (seconds(0.25), slide(-1)),
    "recover_L": (seconds(0.5), recover(1)),
    "recover_R": (seconds(0.5), recover(-1)),
}

# The torso as rings of (height, half-width across, half-depth) in the rest pose; the same numbers as the shirt in chibi.py.
TORSO = ((0.215, 0.168, 0.138), (0.240, 0.171, 0.141), (0.300, 0.172, 0.145), (0.370, 0.168, 0.142), (0.440, 0.160, 0.133), (0.510, 0.146, 0.120), (0.560, 0.118, 0.100), (0.590, 0.080, 0.075))
FOREARM_RADIUS, HAND_RADIUS = 0.04, 0.05


def _torso_gap(armature, point):
    """Metres from `point` to the torso surface (negative: inside), measured in the rest pose of the bone that carries that part."""
    bones, world = armature.pose.bones, armature.matrix_world
    for name, low, high in (("hips", 0.0, 0.31), ("spine", 0.31, 0.42), ("chest", 0.42, 9.0)):
        bone = bones[name]
        rest = world @ bone.bone.matrix_local
        q = (world @ bone.matrix @ rest.inverted()).inverted() @ point
        if low <= q.z < high:
            break
    z = min(max(q.z, TORSO[0][0]), TORSO[-1][0])
    for (z0, a0, b0), (z1, a1, b1) in zip(TORSO, TORSO[1:]):
        if z <= z1:
            k = (z - z0) / (z1 - z0)
            a, b = a0 + (a1 - a0) * k, b0 + (b1 - b0) * k
            break
    return (math.hypot(q.x / a, q.y / b) - 1) * min(a, b)


def _head_gap(armature, point):
    bone = armature.pose.bones["head"]
    world = armature.matrix_world
    rest = world @ bone.bone.matrix_local
    q = (world @ bone.matrix @ rest.inverted()).inverted() @ point
    d = Vector([(q - HEAD_CENTRE)[i] / HEAD_RADII[i] for i in range(3)])
    return (d.length - 1) * min(HEAD_RADII)


def arm_clearance(armature, clip, frames):
    """The closest any part of an arm or hand comes to the torso, the head or the other arm in a clip, in metres
    (negative: inside). Returns (closest, frame, what). Sampled along each upper arm (axis only), forearm and hand."""
    best = (9.0, 0, "")
    for frame in range(frames + 1):
        show_clip(armature, clip, frame)
        bpy.context.view_layer.update()
        bones, world = armature.pose.bones, armature.matrix_world
        parts = {}
        for side in "LR":
            shoulder, elbow = (world @ bones[n].head for n in (f"upper_arm_{side}", f"lower_arm_{side}"))
            wrist = world @ bones[f"hand_{side}"].head
            tail = world @ bones[f"hand_{side}"].tail
            palm = wrist + (tail - wrist).normalized() * PALM
            samples = [(shoulder.lerp(elbow, 0.35 + 0.65 * i / 4), 0.0) for i in range(5)]
            samples += [(elbow.lerp(wrist, i / 5), FOREARM_RADIUS) for i in range(6)]
            samples += [(palm, HAND_RADIUS)]
            parts[side] = samples
        for side, samples in parts.items():
            for i, (point, radius) in enumerate(samples):
                for what, gap in (("torso", _torso_gap(armature, point)), ("head", _head_gap(armature, point))):
                    if gap - radius < best[0]:
                        best = (gap - radius, frame, f"{side} arm sample {i} / {what}")
        for (a, ra), (b, rb) in ((x, y) for x in parts["L"][5:] for y in parts["R"][5:]):
            if (a - b).length - ra - rb < best[0]:
                best = ((a - b).length - ra - rb, frame, "arm / other arm")
    return best


def feet_apart(armature, body, clip, frames):
    """The widest the feet get apart in a clip: (metres between the two ankles, metres across the soles, frame)."""
    best = (0.0, 0.0, 0)
    for frame in range(frames + 1):
        show_clip(armature, clip, frame)
        bpy.context.view_layer.update()
        ankle = armature.matrix_world @ armature.pose.bones["foot_L"].head
        other = armature.matrix_world @ armature.pose.bones["foot_R"].head
        evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = evaluated.to_mesh()
        xs = [v.co.x for v in mesh.vertices if v.co.z < 0.06]
        evaluated.to_mesh_clear()
        if abs(ankle.x - other.x) > best[0]:
            best = (abs(ankle.x - other.x), max(xs) - min(xs), frame)
    return best


def key_pose(armature, frame):
    """Hip height, the lead leg's angle from vertical and its knee bend at one frame of slide_L."""
    show_clip(armature, "slide_L", frame)
    bpy.context.view_layer.update()
    bones, world = armature.pose.bones, armature.matrix_world
    hip, knee, ankle = (world @ bones[n].head for n in ("upper_leg_L", "lower_leg_L", "foot_L"))
    thigh, shin = knee - hip, ankle - knee
    angle = math.degrees(math.atan2(abs(ankle.x - hip.x), hip.z - ankle.z))
    bend = math.degrees(thigh.angle(shin))
    return world @ bones["hips"].head, angle, bend


def pixels(path):
    image = bpy.data.images.load(str(path))
    w, h = image.size
    data = np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(image)
    return data


def save(data, path):
    h, w = data.shape[:2]
    image = bpy.data.images.new("out", w, h, alpha=True)
    image.pixels.foreach_set(data.ravel())
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)


def slide_strip(armature, side, path):
    """8 frames of slide_<side> then 6 of recover_<side> in one row, from the front, the model moved as the game moves it."""
    width, height, ppm = 2.4, 1.2, 130
    setup_pictures(size=(round(width * ppm), round(height * ppm)))
    slide_clip, recover_clip = f"slide_{side}", f"recover_{side}"
    slide_frames, recover_frames = CLIPS[slide_clip][0], CLIPS[recover_clip][0]
    sign = 1 if side == "L" else -1
    steps = [(slide_clip, round(i * slide_frames / 7), sign * LANE * round(i * slide_frames / 7) / slide_frames) for i in range(8)]
    steps += [(recover_clip, round(i * recover_frames / 5), sign * LANE) for i in range(1, 7)]
    tiles, scratch = [], path.with_suffix(".tile.png")
    for clip, frame, x in steps:
        armature.location.x = x
        show_clip(armature, clip, frame)
        bpy.context.view_layer.update()
        take_picture(scratch, VIEWS["front"], (sign * LANE / 2, 0, 0.5), width)
        tiles.append(pixels(scratch))
    armature.location.x = 0.0
    scratch.unlink()
    save(np.concatenate(tiles, axis=1), path)


if __name__ == "__main__":
    armature, body = deliver(
        DANCER,
        CLIPS,
        loops=("idle",),
        max_tris=4000,
        extra=[("shout_peak.png", "front", "shout", seconds(0.6) // 2), ("slide_end.png", "front", "slide_L", seconds(0.25))],
    )
    folder = OUT / "dancer"
    lines = []
    for clip, (frames, _) in CLIPS.items():
        low, high = widest(armature, body, clip, frames)
        lines.append(f"- Note: `{clip}` is {high - low:.2f} m wide at its widest ({low:.2f} to {high:.2f} m).\n")
    ankles, soles, at = feet_apart(armature, body, "slide_L", CLIPS["slide_L"][0])
    lines.append(f"- Note: widest stance in `slide_L` (frame {at}): ankle to ankle {ankles:.2f} m.\n")
    hips, angle, bend = key_pose(armature, at)
    lines.append(f"- Note: key pose of `slide_L` (frame {at}): hips {hips.z:.2f} m high, leg {angle:.0f} degrees from vertical, knee bend {bend:.0f} degrees.\n")
    stats = folder / "stats.md"
    stats.write_text(stats.read_text() + "".join(lines))
    print("".join(lines), end="")
    worst = 9.0
    for clip, (frames, _) in CLIPS.items():
        gap, frame, what = arm_clearance(armature, clip, frames)
        worst = min(worst, gap)
        lines.append(f"- Note: closest an arm or hand comes to the body in `{clip}` (frame {frame}, {what}): {gap * 100:.1f} cm.\n")
        print(lines[-1], end="")
    stats.write_text(stats.read_text() + "".join(lines[-len(CLIPS):]))
    slide_strip(armature, "L", folder / "slide_L_strip.png")
    slide_strip(armature, "R", folder / "slide_R_strip.png")
    strip(armature, "shout", seconds(0.6), folder / "shout_strip.png")
    if worst < 0:
        sys.exit(f"an arm or hand goes through the body: {worst * 100:.1f} cm")
