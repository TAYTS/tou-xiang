"""What the parent/child pairs share (build_parent_child.py and its variants): where they stand, the idle clip, the delivery.

Two skeletons in one file: the grown-up's bones are the normal 18, the child's have `child_` in front. Clip: idle.
"""

from chibi import BASE_HEIGHT, Character, Pose, seconds
from street import deliver_pair, plant_feet, wave

PARENT_X, CHILD_X = -0.25, 0.25  # metres from the middle of the pair
HANDS = (0.03, -0.06, 0.31)  # where the joined hands rest: x, y, z in metres (y is minus the way they face)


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


def child_idle_for(child, hands=HANDS):
    """The child's idle: it sways and bobs, and its right hand rests at `hands`."""
    scale = child.height / BASE_HEIGHT

    def child_idle(t):
        sway, bob = wave(t), wave(t, 2, 0.25)
        p = Pose()
        p.turn("hips", 0, 3 * sway, 2 * sway)
        plant_feet(p, 3 * sway, 2 * sway)
        p.turn("spine", 0, -1.5 * sway)
        p.turn("chest", 0, -1 * sway)
        p.turn("head", 2.5 * bob, -3 * sway, -3 * sway)
        p.arm("L", swing=3 * sway, out=8 + 3 * sway, elbow=10)
        p.reach("R", left=(hands[0] - child.at) / scale, forward=-hands[1] / scale, up=hands[2] / scale)
        p.up = 0.012 * (0.5 - 0.5 * wave(t, 2, 0.25))  # two light bounces in a loop, never below the ground
        return p

    return child_idle


def grown_up(name, **look):
    return Character(name, at=PARENT_X, **look)


def child_of(**look):
    return Character("child", at=CHILD_X, prefix="child_", **look)


def deliver_pair_of(name, parent, child, hands=HANDS, view=(0.55, 1.75)):
    """`view` = (height of the picture's centre, width of the picture), metres: raise it for a tall parent."""
    deliver_pair(name, parent, child, (seconds(2.4), parent_idle, child_idle_for(child, hands)), max_tris=5000, max_width=1.2, view=view)
