"""A parent and a child standing side by side, hand in hand. Two skeletons in one file: the parent's bones
are the normal 18, the child's have `child_` in front. Clip: idle."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import BASE_HEIGHT, Character, Pose, seconds  # noqa: E402
from street import deliver_pair, plant_feet, wave  # noqa: E402

PARENT_X, CHILD_X = -0.25, 0.25  # metres from the middle of the pair
HANDS = (0.03, -0.06, 0.31)  # where the joined hands rest: x, y, z in metres (y is minus the way they face)

PARENT = Character(
    "parent",
    hair_style="ponytail",
    shirt="pink",
    trim="gold",
    bottoms="cloth_dark",
    long_trousers=True,
    detail=0.5,
    at=PARENT_X,
)
CHILD = Character(
    "child",
    height=0.8,
    hair_style="pigtails",
    shirt="amber_light",
    trim="deep_red",
    bottoms="night_navy",
    detail=0.45,
    at=CHILD_X,
    prefix="child_",
)


def parent_idle(t):
    """The parent's left arm is not set here: the clip puts that hand wherever the child's hand is."""
    breath, shift = wave(t), wave(t, 1, 0.25)
    p = Pose()
    p.turn("hips", 0, 2 * shift)
    plant_feet(p, 2 * shift)
    p.turn("spine", 1.0 * breath, -1 * shift)
    p.turn("chest", 1 + 1.0 * breath)
    p.turn("head", -1.5 * breath, 3 * wave(t, 1, 0.2), 4 * shift)
    p.arm("R", swing=2 * breath, out=6 + 2 * shift, elbow=8)
    return p


def child_idle(t):
    sway, bob = wave(t), wave(t, 2, 0.25)
    scale = CHILD.height / BASE_HEIGHT
    p = Pose()
    p.turn("hips", 0, 3 * sway, 2 * sway)
    plant_feet(p, 3 * sway, 2 * sway)
    p.turn("spine", 0, -1.5 * sway)
    p.turn("chest", 0, -1 * sway)
    p.turn("head", 2.5 * bob, -3 * sway, -3 * sway)
    p.arm("L", swing=3 * sway, out=8 + 3 * sway, elbow=10)
    p.reach("R", left=(HANDS[0] - CHILD_X) / scale, forward=-HANDS[1] / scale, up=HANDS[2] / scale)
    p.up = 0.012 * (0.5 - 0.5 * wave(t, 2, 0.25))  # two light bounces in a loop, never below the ground
    return p


CLIP = (seconds(2.4), parent_idle, child_idle)

if __name__ == "__main__":
    deliver_pair("parent_child", PARENT, CHILD, CLIP, max_tris=5000, max_width=1.2)
