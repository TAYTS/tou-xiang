"""The three small street props (build_lantern_yuanbao.py, build_stool.py, build_table_round.py).

Game axes, metres (see street_kit.py): x across the street, y up, z along the street.
- The 元宝 cluster hangs from the top of one cord; its origin is that top, like lantern_red.glb, so it hangs from the same hooks.
- The kopitiam stool and the round marble table stand on the ground with the origin at their centre. Both are instanced:
  one mesh, one material, no rig.
No text anywhere.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Quaternion, Vector  # noqa: E402

from street_kit import to_blender  # noqa: E402


def yaw(p, angle):
    """A game point turned about the vertical axis (the same turn as a Blender rotation about +Z)."""
    c, s = math.cos(angle), math.sin(angle)
    return (p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c)


def loft(kit, rings, colours):
    """Join rings of game points into a closed skin (a one-point ring is a tip). `colours[i]` colours the band after ring i.
    Each face is wound to look away from the middle of the two rings it joins."""
    centres = [sum((Vector(p) for p in ring), Vector()) / len(ring) for ring in rings]
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        mid = (centres[i] + centres[i + 1]) / 2
        if len(a) == 1 or len(b) == 1:
            tip, many = (a[0], b) if len(a) == 1 else (b[0], a)
            for k in range(len(many)):
                pts = [tip, many[k], many[(k + 1) % len(many)]]
                kit.face(pts, sum((Vector(p) for p in pts), Vector()) / 3 - mid, colours[i])
        else:
            n = len(a)
            for k in range(n):
                j = (k + 1) % n
                pts = [a[k], a[j], b[j], b[k]]
                kit.face(pts, sum((Vector(p) for p in pts), Vector()) / 4 - mid, colours[i])


# --- The 元宝 lantern cluster ---

INGOT_LENGTH, INGOT_HALF_WIDTH, INGOT_DEPTH, INGOT_LIFT = 0.32, 0.085, 0.07, 0.06
HUMP_TOP = 0.085  # the top of the hump above the middle of the ingot
# (x, height of the middle, z, turn in degrees) of each ingot: staggered left and right of the one cord
INGOTS = [(0.20, -0.26, 0.0, 20), (-0.22, -0.43, 0.06, -25), (0.20, -0.60, -0.06, -15), (-0.22, -0.77, 0.0, 15), (0.0, -0.94, 0.0, 0)]


def ingot_rings(sides=8):
    """The body of a gold ingot: a boat whose two ends curl up, seen from the side; the upper half is shallower than the lower."""
    stations = (-1.0, -0.8, -0.45, 0.0, 0.45, 0.8, 1.0)
    rings = []
    for t in stations:
        if abs(t) == 1.0:
            rings.append([(t * INGOT_LENGTH / 2, INGOT_LIFT, 0.0)])
            continue
        s = math.sqrt(1 - t * t)
        centre = INGOT_LIFT * t * t
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            up = math.sin(a)
            ring.append((t * INGOT_LENGTH / 2, centre + (0.5 * INGOT_DEPTH if up > 0 else INGOT_DEPTH) * s * up, INGOT_HALF_WIDTH * s * math.cos(a)))
        rings.append(ring)
    return rings


def ingot(kit, at, turn):
    """One ingot lantern with the middle of its body at `at`, turned `turn` radians; its hanging point is the top of the hump."""
    ax, ay, az = at

    def put(p):
        q = yaw(p, turn)
        return (q[0] + ax, q[1] + ay, q[2] + az)

    rings = [[put(p) for p in ring] for ring in ingot_rings()]
    loft(kit, rings, ["gold"] * 6)
    hump = put((0.0, 0.03, 0.0))
    kit.ellipsoid(to_blender(hump), (0.085, 0.05, 0.055), {}, "amber_light", sides=8, bands=4, turn=Quaternion((0, 0, 1), turn))
    low = ay - INGOT_DEPTH
    kit.ball((ax, low - 0.008, az), (0.014,) * 3, "gold", sides=5, bands=3)
    kit.stack([((ax, low - 0.13, az), 0.024, "lantern_red"), ((ax, low - 0.02, az), 0.006, "gold")], sides=6, caps=(True, False))
    return (ax, ay + HUMP_TOP, az)


def lantern_yuanbao(kit):
    """Five ingot lanterns on short threads from one cord, at different heights."""
    bottom = INGOTS[-1][1] + HUMP_TOP
    kit.cylinder((0, 0, 0), (0, bottom, 0), 0.008, 0.008, "gold", sides=4, caps=(False, False))
    for x, y, z, degrees in INGOTS:
        hang = ingot(kit, (x, y, z), math.radians(degrees))
        if abs(x) > 1e-6:  # a thread from the cord, 0.1 m above the hump, to the hanging point
            kit.cylinder((0, hang[1] + 0.10, 0), hang, 0.005, 0.005, "gold", sides=4, caps=(False, False))


# --- The kopitiam stool ---

STOOL_HEIGHT = 0.45


def stool(kit):
    """The red plastic stool: a round seat 0.30 m across with a hand hole in the middle, four splayed legs and a ring brace."""
    kit.stack(
        [
            ((0, 0.400, 0), 0.125, "lantern_red"),
            ((0, 0.418, 0), 0.150, "lantern_red"),
            ((0, 0.440, 0), 0.150, "lantern_red"),
            ((0, STOOL_HEIGHT, 0), 0.135, "lantern_red"),
            ((0, STOOL_HEIGHT, 0), 0.060, "deep_red"),
            ((0, 0.432, 0), 0.052, "deep_red"),
        ],
        sides=12,
    )
    top, foot, ground = 0.075, 0.125, 0.003  # leg end x and z under the seat, and on the ground
    for sx in (-1, 1):
        for sz in (-1, 1):
            kit.cylinder((sx * foot, ground, sz * foot), (sx * top, 0.41, sz * top), 0.016, 0.02, "lantern_red", sides=6, caps=(False, False))
    # the ring brace, 0.17 m up, where the legs are 0.104 m from the middle on each axis: four thin bars joining them
    for s in (-1, 1):
        kit.box(-0.104, 0.104, 0.15, 0.19, s * 0.104 - 0.007, s * 0.104 + 0.007, "deep_red")
        kit.box(s * 0.104 - 0.007, s * 0.104 + 0.007, 0.15, 0.19, -0.104, 0.104, "deep_red")


# --- The round marble table ---

TABLE_HEIGHT = 0.75


def table_round(kit):
    """A cast-iron style pedestal in wood_brown under a thin dark edge band and a cream marble top 0.75 m across."""
    kit.stack(
        [
            ((0, 0.0, 0), 0.26, "wood_brown"),
            ((0, 0.022, 0), 0.26, "wood_brown"),
            ((0, 0.048, 0), 0.15, "wood_brown"),
            ((0, 0.08, 0), 0.052, "wood_brown"),
            ((0, 0.60, 0), 0.04, "wood_brown"),
            ((0, 0.66, 0), 0.075, "wood_brown"),
            ((0, 0.70, 0), 0.12, "wood_brown"),
        ],
        sides=12,
        caps=(False, False),
    )
    kit.stack(
        [
            ((0, 0.700, 0), 0.340, "stone_dark"),
            ((0, 0.706, 0), 0.375, "stone_dark"),
            ((0, 0.735, 0), 0.375, "wall_cream"),
            ((0, TABLE_HEIGHT, 0), 0.360, "wall_cream"),
        ],
        sides=20,
    )
