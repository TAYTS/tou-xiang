"""The player: a young man in a red CNY shirt and dark shorts, with all his clips."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import BONES, Character, Pose, add_clip, blend, build_character, seconds, show_clip  # noqa: E402
from common import (  # noqa: E402
    OUT,
    VIEWS,
    check_glb,
    export_glb,
    out_dir,
    palette_material,
    reset_scene,
    setup_pictures,
    take_picture,
)

PLAYER = Character("player", back="orange")


def wave(t, cycles=1.0, shift=0.0):
    return math.sin(2 * math.pi * (t * cycles + shift))


def hold_sticks(p, side=0.0, lift=0.0):
    """Sticks upright in the right hand, in front of the shoulder; `side` moves it outwards."""
    p.reach("R", left=-0.17 - side, forward=0.20, up=0.43 + lift)
    p.prop = (12, -6)


def both_hands(p, tilt, forward=0.0, lift=0.0):
    """Both hands on the sticks, in front of the chest. `tilt` tips the sticks forward."""
    p.reach("L", left=0.030, forward=0.225 + forward, up=0.44 + lift)
    p.reach("R", left=-0.022, forward=0.235 + forward, up=0.45 + lift)
    p.prop = (tilt, 0)


def idle(t):
    p = Pose()
    breath = wave(t)
    p.turn("spine", 1.5 * breath)
    p.turn("chest", 1 + 1.5 * breath)
    p.turn("head", -2 * breath, 3 * wave(t, 1, 0.2))
    hold_sticks(p, lift=0.006 * breath)
    p.arm("L", swing=3 * breath, out=2 + 2 * breath, elbow=14)
    return p


def run_hand(p):
    p.reach("R", left=-0.33, forward=0.13, up=0.47, elbow_out=1)
    p.prop = (16, -12)


def run(t):
    p = Pose()
    stride = wave(t)
    p.turn("hips", 9, 3 * stride, 9 * stride)
    p.turn("spine", 5, -2 * stride, -8 * stride)
    p.turn("chest", 4, -1 * stride, -9 * stride)
    p.turn("neck", -6)
    p.turn("head", -8 + 3 * wave(t, 2, 0.1), 0, 8 * stride)
    for side, shift in (("R", 0.0), ("L", 0.5)):
        s = wave(t, 1, shift)
        ahead = wave(t, 1, shift + 0.25)  # the leg is on its way forward
        p.leg(side, swing=12 + 56 * s, knee=34 + 46 * max(0, ahead) + 14 * max(0, -s), foot=8 - 16 * s)
    p.arm("L", swing=58 * stride, out=14, elbow=78, inward=12)
    # the sticks stay steady, out to the side where the camera behind can see them
    run_hand(p)
    p.up = 0.055 * (0.5 + 0.5 * wave(t, 2, -0.25))
    return p


def lean(side):
    s = 1 if side == "L" else -1

    def pose_at(t):
        k = blend(t, (0, 0), (0.4, 1), (1, 0))
        p = Pose()
        p.turn("hips", 9, 17 * s * k, 10 * s * k)
        p.turn("spine", 5, 7 * s * k, 5 * s * k)
        p.turn("chest", 4, 5 * s * k)
        p.turn("neck", -6)
        p.turn("head", -8, -14 * s * k, 8 * s * k)
        near, far = ("L", "R") if side == "L" else ("R", "L")
        p.leg(near, swing=12 + 24 * k, knee=34 + 22 * k, foot=8, out=16 * k)
        p.leg(far, swing=12 - 34 * k, knee=34 + 6 * k, foot=8, out=12 * k)
        p.arm("L", swing=10 * k, out=14 + 34 * k, elbow=78 - 30 * k, inward=12)
        run_hand(p)
        p.up = 0.03 * k
        return p

    return pose_at


def shake_off(t):
    fade = blend(t, (0, 0), (0.12, 1), (0.6, 0.8), (1, 0))
    shake = wave(t, 5) * fade
    crouch = blend(t, (0, 0), (0.15, 1), (0.7, 0.6), (1, 0))
    p = Pose()
    p.turn("hips", 6 * crouch, 0, 8 * shake)
    p.turn("spine", 8 * crouch, 0, 10 * shake)
    p.turn("chest", 4 * crouch, 5 * shake)
    p.turn("head", -6 * crouch, 10 * shake, -32 * wave(t, 5, -0.12) * fade)
    for side in "LR":
        p.leg(side, swing=26 * crouch, knee=48 * crouch, foot=-22 * crouch, out=5 * crouch)
    p.arm("L", swing=18 * crouch, out=46 * crouch + 12 * shake, elbow=14 + 40 * crouch)
    hold_sticks(p, side=0.12 * crouch)
    return p


def fall(t):
    """Trip, fly with arms out, land on the face, feet flip up, then flat out."""
    over = blend(t, (0, 9), (0.12, 26), (0.36, 92), (1, 90))
    flip = blend(t, (0.32, 0), (0.48, 1), (0.66, 0.12), (0.76, 0.3), (0.88, 0))
    flail = blend(t, (0, 0), (0.2, 1), (0.36, 1), (0.5, 0))
    flat = blend(t, (0.3, 0), (0.46, 1))
    p = Pose()
    p.turn("hips", over + 16 * flip)
    p.turn("spine", -6 * flat - 6 * flip)
    p.turn("chest", -4 * flat - 6 * flip)
    p.turn("neck", -10 * flail)
    p.turn("head", -24 * flail - 4 * flat, 0, 0)
    for side, s in (("L", 1), ("R", -1)):
        kick = 46 * wave(t, 4, 0.25 * s) * flail
        p.leg(side, swing=kick - 14 * flat - 12 * flip, knee=30 * flail + 85 * flip, foot=45 * flat, out=12 * flat)
        p.arm(side, swing=80 * flail, out=20 + 62 * flat + 22 * s * wave(t, 4) * flail, elbow=30 * flail)
    p.prop = (16 + 72 * blend(t, (0.1, 0), (0.4, 1)), -12)
    p.up = blend(t, (0, 0), (0.2, 0.16), (0.36, 0), (0.44, 0.03), (0.52, 0))
    p.forward = blend(t, (0, 0), (0.36, 0.1))
    return p


def bow(t):
    k = math.sin(math.pi * t) ** 2
    p = Pose()
    p.turn("spine", 34 * k)
    p.turn("chest", 24 * k)
    p.forward = -0.03 * k
    for side in "LR":
        # legs lean back a little from the ankles so the feet stay put
        p.leg(side, swing=8 * k, foot=8 * k)
    both_hands(p, tilt=24 + 58 * k)
    return p


def place_sticks(t):
    k = blend(t, (0, 0), (0.45, 1), (0.6, 1), (1, 0))
    p = Pose()
    p.turn("spine", 16 * k)
    p.turn("chest", 12 * k)
    p.turn("head", -10 * k)
    both_hands(p, tilt=24 + 22 * k, forward=0.03 * k, lift=-0.03 * k)
    return p


def celebrate(t):
    crouch = blend(t, (0, 0), (0.14, 1), (0.26, 0), (0.52, 0), (0.62, 0.8), (0.8, 0))
    air = blend(t, (0.2, 0), (0.28, 0.35), (0.4, 1), (0.52, 0.35), (0.6, 0))
    arms = blend(t, (0.1, 0), (0.34, 1), (0.82, 1), (1, 0))
    p = Pose()
    p.turn("spine", 12 * crouch - 6 * arms)
    p.turn("chest", 6 * crouch - 4 * arms)
    p.turn("head", -8 * arms, 5 * wave(t, 2) * arms)
    for side in "LR":
        p.leg(side, swing=34 * crouch + 26 * air, knee=62 * crouch + 60 * air, foot=-28 * crouch + 20 * air, out=10 * air)
    p.arm("L", swing=20 * arms, out=2 + 98 * arms, elbow=14 - 4 * arms)
    p.reach("R", left=-0.17 - 0.18 * arms, forward=0.20 - 0.11 * arms, up=0.43 + 0.17 * arms)
    p.prop = (12 - 6 * arms, -6 - 10 * arms)
    p.up = 0.2 * air
    return p


CLIPS = {
    "idle": (seconds(2.0), idle),
    "run": (16, run),
    "lean_L": (12, lean("L")),
    "lean_R": (12, lean("R")),
    "shake_off": (seconds(1.0), shake_off),
    "fall": (seconds(1.2), fall),
    "bow": (seconds(0.7), bow),
    "place_sticks": (seconds(0.8), place_sticks),
    "celebrate": (seconds(1.5), celebrate),
}

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    armature, body = build_character(PLAYER, palette_material(assets))
    for clip, (frames, pose_at) in CLIPS.items():
        add_clip(armature, body, clip, frames, pose_at, PLAYER.height)
    show_clip(armature, None, 0)
    path = assets / "characters" / "player.glb"
    export_glb(path, animated=True)
    check_glb(
        path,
        max_tris=5000,
        materials=["palette"],
        bones=BONES,
        clips=CLIPS,
        loops=("idle", "run"),
        height=PLAYER.height,
    )
    show_clip(armature, None, 0)
    setup_pictures()
    for view, direction in VIEWS.items():
        take_picture(OUT / "player" / f"{view}.png", direction, (0, 0, 0.55), 1.35)
