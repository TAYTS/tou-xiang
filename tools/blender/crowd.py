"""The background crowd: one build for all three, only colours and hair change. Softer colours than the
people you dodge, so they read as background. Clip: idle."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character, Pose, seconds  # noqa: E402
from street import deliver, plant_feet, wave  # noqa: E402

LOOKS = {
    "crowd_a": dict(skin="skin_light", hair_style="bob", shirt="deep_red", trim="wall_cream", bottoms="cloth_dark"),
    "crowd_b": dict(
        skin="skin_tan", hair_style="short", shirt="amber_light", trim="wall_cream", bottoms="night_navy", long_trousers=True, hat=True
    ),
    "crowd_c": dict(skin="skin_light", hair_style="topknot", shirt="pink", trim="wall_cream", bottoms="roof_slate", long_trousers=True),
}


def idle(t):
    breath, shift = wave(t), wave(t, 1, 0.25)
    p = Pose()
    p.turn("hips", 0, 2 * shift)
    plant_feet(p, 2 * shift)
    p.turn("spine", 1.2 * breath, -1 * shift)
    p.turn("chest", 1 + 1.2 * breath)
    p.turn("head", -1.5 * breath, 2 * shift, 4 * wave(t, 1, 0.1))
    p.arm("L", swing=2 * breath, out=5 + 2 * shift, elbow=8)
    p.arm("R", swing=-2 * breath, out=5 - 2 * shift, elbow=8)
    return p


CLIPS = {"idle": (seconds(2.6), idle)}


def build(name):
    deliver(Character(name, detail=0.45, **LOOKS[name]), CLIPS, loops=("idle",), max_tris=2000)
