"""The two hawker stalls (build_stall_baozi.py, build_stall_noodle.py): a wooden cart with a canopy.

Game axes, origin on the ground at the centre. The runner comes from -Z, so the front (the decorated side, the canopy
fringe and the sign) faces -Z. At most 1.2 m wide (X) and 1.0 m deep (Z); about 1.5 m tall with the canopy.
Steam is done in code: no steam geometry.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

COUNTER = 0.87  # top of the counter
FRONT = -0.46  # the counter's front edge (z)


def wheel(kit, side):
    """A spoked wheel on one side of the cart (side -1 or +1), its outer face at x = side * 0.58."""
    x0, x1 = (0.52, 0.58) if side > 0 else (-0.58, -0.52)
    kit.cylinder((x0, 0.26, 0.0), (x1, 0.26, 0.0), 0.26, 0.26, "wood_brown", sides=12)
    kit.cylinder((x0 - 0.005, 0.26, 0.0), (x1 + 0.005, 0.26, 0.0), 0.06, 0.06, "gold", sides=8)
    a0, a1, ends = (x1, x1 + 0.008, ("+",)) if side > 0 else (x0 - 0.008, x0, ("-",))
    for du, dv in ((0.22, 0.0), (0.0, 0.22)):  # two crossing lighter bars on the outside read as spokes
        kit.bar((-du, 0.26 - dv), (du, 0.26 + dv), 0.035, a0, a1, "skin_tan", axis="x", ends=ends)


def cart(kit, body, panel, canopy_colours, canopy_front, canopy_back, canopy_depth_front=-0.5, valance=True):
    """Wheels, body, counter, push handles, four posts and a sloping awning. Returns nothing; adds to `kit`."""
    for side in (-1, 1):
        wheel(kit, side)
    kit.box(-0.53, 0.53, 0.235, 0.285, -0.04, 0.04, "cloth_dark")  # axle
    kit.box(-0.5, 0.5, 0.3, 0.82, -0.42, 0.42, body, omit=("y-",))  # the cart body
    kit.box(-0.5, 0.5, 0.3, 0.36, -0.435, 0.435, "cloth_dark", omit=("y-",))  # dark skirt
    kit.box(-0.54, 0.54, 0.82, COUNTER, FRONT, 0.46, "skin_tan", top="wall_cream", omit=("y-",))  # counter top
    for x in (-0.38, 0.38):  # push handles at the back, and legs that hold the cart level
        kit.box(x - 0.025, x + 0.025, 0.5, 0.55, 0.42, 0.5, "wood_brown")
        kit.box(x - 0.03, x + 0.03, 0.0, 0.3, 0.34, 0.4, "wood_brown", omit=("y-",))
    # the front panel with a gold frame
    kit.box(-0.4, 0.4, 0.4, 0.76, -0.445, -0.42, panel, omit=("z+", "y-"))
    for x0, x1, y0, y1 in ((-0.4, 0.4, 0.74, 0.76), (-0.4, 0.4, 0.4, 0.42), (-0.4, -0.38, 0.4, 0.76), (0.38, 0.4, 0.4, 0.76)):
        kit.box(x0, x1, y0, y1, -0.455, -0.42, "gold", omit=("z+",))
    # posts and awning
    z0, z1 = canopy_depth_front, 0.5

    def awning_at(z):
        return canopy_front + (canopy_back - canopy_front) * (z - z0) / (z1 - z0)

    for x in (-0.52, 0.52):
        for z in (-0.42, 0.42):
            kit.box(x - 0.02, x + 0.02, COUNTER, awning_at(z) + 0.015, z - 0.02, z + 0.02, "wood_brown")
    count = len(canopy_colours)
    width = 1.16 / count
    for i in range(count):
        x0 = -0.58 + i * width
        c = canopy_colours[i]
        kit.face(
            [(x0, canopy_front + 0.03, z0), (x0 + width, canopy_front + 0.03, z0), (x0 + width, canopy_back + 0.03, z1), (x0, canopy_back + 0.03, z1)],
            (0, 1, 0),
            c,
        )
        if valance:  # a hanging triangle at the front edge
            kit.face(
                [(x0, canopy_front + 0.03, z0), (x0 + width / 2, canopy_front - 0.07, z0), (x0 + width, canopy_front + 0.03, z0)],
                (0, 0, -1),
                c,
            )
            kit.face(
                [(x0, canopy_front + 0.03, z0), (x0 + width / 2, canopy_front - 0.07, z0), (x0 + width, canopy_front + 0.03, z0)],
                (0, 0, 1),
                "deep_red",
            )
    kit.face([(-0.58, canopy_front, z0), (-0.58, canopy_back, z1), (0.58, canopy_back, z1), (0.58, canopy_front, z0)], (0, -1, 0), "deep_red")
    kit.face([(-0.58, canopy_front, z0), (-0.58, canopy_front + 0.03, z0), (-0.58, canopy_back + 0.03, z1), (-0.58, canopy_back, z1)], (-1, 0, 0), canopy_colours[0])
    kit.face([(0.58, canopy_front, z0), (0.58, canopy_front + 0.03, z0), (0.58, canopy_back + 0.03, z1), (0.58, canopy_back, z1)], (1, 0, 0), canopy_colours[-1])
    kit.face([(-0.58, canopy_back, z1), (0.58, canopy_back, z1), (0.58, canopy_back + 0.03, z1), (-0.58, canopy_back + 0.03, z1)], (0, 0, 1), "deep_red")


def steamer(kit, cx, cz, count, r=0.2, lid=True, buns=False):
    """A stack of bamboo baskets standing on the counter. Returns the height of the top."""
    y = COUNTER
    for k in range(count):
        top = k == count - 1
        kit.stack([((cx, y, cz), r * 0.94, "skin_tan"), ((cx, y + 0.09, cz), r * 0.96, "skin_tan" if not (top and buns) else "wood_brown")], sides=8, caps=(False, top and buns))
        kit.stack([((cx, y + 0.085, cz), r * 1.05, "wood_brown"), ((cx, y + 0.11, cz), r * 1.05, "wood_brown")], sides=8)
        y += 0.11
    if lid:
        kit.ball((cx, y, cz), (r * 1.05, 0.07, r * 1.05), "skin_tan", sides=8, bands=4)
        kit.ball((cx, y + 0.075, cz), (0.03, 0.03, 0.03), "lantern_red", sides=6, bands=4)
        return y + 0.1
    return y


def bun(kit, x, y, z, r=0.07):
    kit.ball((x, y, z), (r, r * 0.85, r), "steam_white", sides=8, bands=5)
    kit.ball((x, y + r * 0.8, z), (0.012, 0.012, 0.012), "pink", sides=4, bands=3)  # the red dot on top


def build_baozi(kit):
    cart(
        kit,
        body="wood_brown",
        panel="deep_red",
        canopy_colours=["lantern_red", "steam_white"] * 4,
        canopy_front=1.4,
        canopy_back=1.5,
    )
    steamer(kit, -0.27, -0.02, 3, lid=True)  # a closed stack
    top = steamer(kit, 0.27, -0.02, 2, lid=False, buns=True)  # an open one, piled with buns
    for k in range(5):
        a = 2 * math.pi * k / 5
        bun(kit, 0.27 + math.cos(a) * 0.1, top + 0.045, -0.02 + math.sin(a) * 0.1)
    bun(kit, 0.27, top + 0.1, -0.02)
    # a little plate of buns at the front, and a bun on the front panel as the sign
    kit.stack([((0.0, COUNTER, -0.3), 0.1, "wood_brown"), ((0.0, COUNTER + 0.02, -0.3), 0.1, "wood_brown")], sides=8)
    for x in (-0.04, 0.04):
        bun(kit, x, COUNTER + 0.065, -0.3, r=0.045)
    kit.ball((0.0, 0.58, -0.445), (0.13, 0.1, 0.035), "steam_white", sides=10, bands=5)
    kit.ball((0.0, 0.67, -0.46), (0.025, 0.02, 0.012), "lantern_red", sides=6, bands=3)


def build_noodle(kit):
    cart(
        kit,
        body="jade",
        panel="wood_brown",
        canopy_colours=["lantern_red"] * 4,
        canopy_front=1.36,
        canopy_back=1.46,
        canopy_depth_front=-0.5,
    )
    # the big pot, soup showing at the rim
    kit.stack([((-0.27, COUNTER, 0.0), 0.2, "roof_slate"), ((-0.27, COUNTER + 0.3, 0.0), 0.25, "roof_slate")], sides=10, caps=(False, False))
    kit.stack([((-0.27, COUNTER + 0.29, 0.0), 0.26, "gold"), ((-0.27, COUNTER + 0.33, 0.0), 0.26, "amber_light")], sides=10)
    kit.box(-0.55, -0.49, COUNTER + 0.2, COUNTER + 0.25, -0.04, 0.04, "cloth_dark")
    kit.box(-0.05, 0.01, COUNTER + 0.2, COUNTER + 0.25, -0.04, 0.04, "cloth_dark")
    # ladle leaning in the pot
    kit.cylinder((-0.3, COUNTER + 0.2, 0.02), (-0.08, COUNTER + 0.45, -0.14), 0.012, 0.012, "wood_brown", sides=5)
    kit.ball((-0.3, COUNTER + 0.3, 0.02), (0.05, 0.03, 0.05), "gold", sides=6, bands=4)
    # bowls: a stack, and one full of noodles
    for k in range(3):
        y = COUNTER + k * 0.045
        kit.stack(
            [((0.17, y, -0.22), 0.035, "steam_white"), ((0.17, y + 0.05, -0.22), 0.085, "lantern_red"), ((0.17, y + 0.057, -0.22), 0.088, "steam_white")],
            sides=8,
        )
    kit.stack(
        [((0.42, COUNTER, -0.25), 0.035, "steam_white"), ((0.42, COUNTER + 0.05, -0.25), 0.085, "lantern_red"), ((0.42, COUNTER + 0.057, -0.25), 0.088, "skin_light")],
        sides=8,
    )
    # chopsticks in a jade holder
    kit.stack([((0.36, COUNTER, 0.2), 0.04, "jade"), ((0.36, COUNTER + 0.11, 0.2), 0.045, "jade")], sides=8)
    for k in range(6):
        a = 2 * math.pi * k / 6
        kit.cylinder(
            (0.36 + math.cos(a) * 0.015, COUNTER + 0.08, 0.2 + math.sin(a) * 0.015),
            (0.36 + math.cos(a) * 0.05, COUNTER + 0.3, 0.2 + math.sin(a) * 0.05),
            0.007,
            0.007,
            "wood_brown" if k % 2 else "gold",
            sides=4,
        )
    # the sign: a gold bowl with two chopsticks
    kit.ball((0.0, 0.58, -0.45), (0.13, 0.1, 0.03), "gold", sides=10, bands=4)
    kit.bar((-0.06, 0.66), (0.1, 0.74), 0.02, -0.46, -0.44, "gold", axis="z", ends=("-",))
    kit.bar((0.0, 0.66), (0.16, 0.74), 0.02, -0.46, -0.44, "gold", axis="z", ends=("-",))


def build(name, builder, notes):
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    builder(kit)
    kit.finish(name, material)
    deliver(
        assets / "props" / f"{name}.glb",
        max_tris=3000,
        size=(560, 560),
        views={
            "front.png": dict(direction=(0, 0.3, -1), centre=(0, 0.75, 0), width=2.0),
            "side.png": dict(direction=(1, 0.2, 0), centre=(0, 0.75, 0), width=2.0),
            "back.png": dict(direction=(0, 0.3, 1), centre=(0, 0.75, 0), width=2.0),
        },
        inside={"x": (-0.6, 0.6), "z": (-0.5, 0.5), "y": (0.0, 1.6)},
        one_mesh=True,
        notes=[
            "Facing: the front (canopy fringe, sign, counter edge) faces -Z, towards the runner; the push handles are at +Z.",
            "Origin: on the ground at the centre of the cart.",
            *notes,
        ],
    )
