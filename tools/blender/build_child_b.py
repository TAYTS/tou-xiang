"""Child B: a boy with short hair and a gold top, holding a red lantern on a stick. Clip: idle_sway."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character, Pose, seconds  # noqa: E402
from street import deliver, plant_feet, wave  # noqa: E402

CHILD = Character(
    "child_b",
    height=0.8,
    skin="skin_tan",
    hair_style="short",
    shirt="gold",
    trim="jade",
    bottoms="deep_red",
    detail=0.65,
    holds="lantern",
)


def idle_sway(t):
    sway, bob = wave(t), wave(t, 2, 0.25)
    p = Pose()
    p.turn("hips", 0, 4 * sway, 2 * sway)
    plant_feet(p, 4 * sway, 2 * sway)
    p.turn("spine", 0, -2 * sway)
    p.turn("chest", 0, -1.5 * sway)
    p.turn("head", 2.5 * bob, -3 * sway, -3 * sway)
    p.arm("L", swing=4 * sway, out=8 + 4 * sway, elbow=10)
    p.reach("R", left=-0.17, forward=0.17, up=0.36)
    p.prop = (6 + 3 * bob, -3 - 8 * sway)
    return p


CLIPS = {"idle_sway": (seconds(2.4), idle_sway)}

if __name__ == "__main__":
    deliver(CHILD, CLIPS, loops=("idle_sway",), max_tris=3000)
