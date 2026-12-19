"""Chibi people on one shared skeleton. Change the Character fields to get a new person.

Measurements below are for a 1.1 m person and are scaled to `height`.
Blender axes: the person faces -Y, up is +Z, the person's left is +X.
"""

import math
from dataclasses import dataclass

import bpy
from mathutils import Matrix, Quaternion, Vector

from common import FPS, SWATCH, MeshBuilder

BASE_HEIGHT = 1.1

HEAD_CENTRE = Vector((0, 0, 0.845))
HEAD_RADII = (0.265, 0.24, 0.24)
SHOULDER = Vector((0.125, 0, 0.535))
ARM_DIRECTION = Vector((math.sin(math.radians(24)), 0, -math.cos(math.radians(24))))
UPPER_ARM, LOWER_ARM, HAND = 0.13, 0.125, 0.07
PALM = 0.032  # wrist to the middle of the palm, where a prop is held
HIP_X = 0.075


@dataclass(frozen=True)
class Character:
    name: str
    height: float = BASE_HEIGHT
    skin: str = "skin_light"
    hair: str = "hair_black"
    hair_style: str = "short"  # short, buns, bob, ponytail, topknot, bun, pigtails, none
    shirt: str = "lantern_red"
    trim: str = "gold"
    bottoms: str = "cloth_dark"
    long_trousers: bool = False
    shoes: str = "cloth_dark"
    soles: str = "stone_dark"
    hat: bool = False  # a round cap in the shirt and trim colours
    back: str = "none"  # picture on the back of the shirt: orange, none
    apron: str = "none"  # colour of an apron over the shirt: any swatch, or none
    holds: str = "none"  # a thing in the right hand: pinwheel, lantern, ladle, fan, none
    headband: str = "none"  # colour of a band round the head with two tails at the back: any swatch, or none
    sash: str = "none"  # colour of a sash round the waist with a knot at the left hip: any swatch, or none
    at: float = 0.0  # where the person stands along x (metres), for files with more than one
    prefix: str = ""  # put in front of every bone name, for the second person in a file
    detail: float = 1.0  # 1 is about 5,000 triangles, 0.65 fits 3,000, 0.45 fits 2,000


def _bones():
    """name -> (parent, head, tail), for a 1.1 m person."""
    bones = {
        "root": (None, (0, 0, 0), (0, 0, 0.08)),
        "hips": ("root", (0, 0, 0.23), (0, 0, 0.31)),
        "spine": ("hips", (0, 0, 0.31), (0, 0, 0.42)),
        "chest": ("spine", (0, 0, 0.42), (0, 0, 0.57)),
        "neck": ("chest", (0, 0, 0.57), (0, 0, 0.62)),
        "head": ("neck", (0, 0, 0.62), (0, 0, 1.08)),
    }
    for side, sign in (("L", 1), ("R", -1)):
        mirror = Vector((sign, 1, 1))
        shoulder = SHOULDER * mirror
        along = ARM_DIRECTION * mirror
        elbow = shoulder + along * UPPER_ARM
        wrist = elbow + along * LOWER_ARM
        bones[f"upper_arm_{side}"] = ("chest", shoulder, elbow)
        bones[f"lower_arm_{side}"] = (f"upper_arm_{side}", elbow, wrist)
        bones[f"hand_{side}"] = (f"lower_arm_{side}", wrist, wrist + along * HAND)
        x = HIP_X * sign
        bones[f"upper_leg_{side}"] = ("hips", (x, 0, 0.23), (x, 0, 0.135))
        bones[f"lower_leg_{side}"] = (f"upper_leg_{side}", (x, 0, 0.135), (x, 0, 0.05))
        bones[f"foot_{side}"] = (f"lower_leg_{side}", (x, 0, 0.05), (x, -0.08, 0.02))
    return bones


BONES = tuple(_bones())


def _on_head(yaw, pitch, lift=0.0):
    """A point on the head and the turn that lays a flat shape on it. Yaw 0 is the face, + is left."""
    y, p = math.radians(yaw), math.radians(pitch)
    ray = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    rx, ry, rz = HEAD_RADII
    point = Vector((ray.x * rx, ray.y * ry, ray.z * rz))
    normal = Vector((point.x / rx**2, point.y / ry**2, point.z / rz**2)).normalized()
    # local -Y points out of the head, local Z stays up
    side = normal.cross(Vector((0, 0, 1))).normalized()
    turn = Matrix((-side, -normal, side.cross(normal) * 1)).transposed()
    if turn.determinant() < 0:
        turn.col[0] = -turn.col[0]
    return HEAD_CENTRE + point + normal * lift, turn.to_quaternion()


def _head(m, c):
    on = {"head": 1}
    m.ellipsoid(HEAD_CENTRE, HEAD_RADII, on, c.skin, sides=20, bands=12)
    for sign in (1, -1):
        point, turn = _on_head(92 * sign, -6, -0.004)
        m.ellipsoid(point, (0.03, 0.024, 0.048), on, c.skin, 8, 6)
        point, turn = _on_head(25 * sign, -5, -0.004)
        m.ellipsoid(point, (0.028, 0.013, 0.043), on, "hair_black", 12, 8, turn)
        point, turn = _on_head(25 * sign + 3, 0.5, 0.008)
        m.ellipsoid(point, (0.009, 0.005, 0.013), on, "steam_white", 6, 4, turn)
        point, turn = _on_head(43 * sign, -21, -0.004)
        m.ellipsoid(point, (0.032, 0.008, 0.02), on, "skin_tan", 10, 4, turn)
        point, turn = _on_head(25 * sign, 14, 0.0)
        tilt = Quaternion((0, 1, 0), math.radians(8 * sign))
        m.ellipsoid(point, (0.032, 0.008, 0.008), on, c.hair, 8, 4, turn @ tilt)
    point, turn = _on_head(0, -11, 0.002)
    m.ellipsoid(point, (0.016, 0.014, 0.012), on, c.skin, 8, 6, turn)
    # smile: a thin crescent of small beads joined into one tube
    previous = None
    for i in range(7):
        t = i / 6 * 2 - 1
        point, _ = _on_head(13 * t, -27 + 5 * t * t, 0.001)
        if previous is not None:
            r = 0.007
            m.tube(
                [(previous, r, r, on, "deep_red"), (point, r, r, on, "deep_red")], 5
            )
        previous = point


def _hairline(yaw, longer=0.0):
    """How far down from the crown the hair reaches, degrees. Yaw 0 is the face. `longer` drops it at the sides and back."""
    a = abs((yaw + 180) % 360 - 180)
    if a < 62:
        return 55 + 7 * math.cos(math.radians(yaw * 6 + 40))  # fringe
    if a < 80:
        return 60 + (a - 62) / 18 * (42 + longer)  # sideburn
    if a < 105:
        return 102 + longer - 12 * math.sin(math.radians((a - 80) / 25 * 180))  # over the ear
    return 102 + longer + 24 * min(1, (a - 105) / 45) + 5 * math.cos(math.radians(yaw * 9)) * min(1, (a - 105) / 20)


def _hair(m, c):
    if c.hair_style == "none":
        return
    on = {"head": 1}
    sides, bands = m.count(36, 18), m.count(9, 5)
    rx, ry, rz = HEAD_RADII
    rings = []
    for i in range(bands + 2):
        ring = []
        for k in range(1 if i == 0 else sides):
            yaw = 360 * k / sides
            t = min(1, i / bands)
            polar = math.radians(_hairline(yaw, 28 if c.hair_style == "bob" else 0) * t)
            # thick over most of the head, rounding off at the edge, then tucked into the head
            grow = -0.012 if i > bands else 0.016 + 0.012 * math.sin(math.pi * min(1, t * 1.05))
            if c.hair_style == "bob" and 0 < i <= bands:
                grow += 0.034 * t  # a rounder, fuller shape
            # vertical locks at the back
            grow += 0.006 * math.cos(math.radians(yaw * 9)) * t if 0 < i <= bands else 0
            y = math.radians(yaw)
            ray = Vector((math.sin(y) * math.sin(polar), -math.cos(y) * math.sin(polar), math.cos(polar)))
            ring.append(HEAD_CENTRE + Vector((ray.x * (rx + grow), ray.y * (ry + grow), ray.z * (rz + grow * 0.75))))
        rings.append(ring)
    m.surface(rings, on, c.hair)
    if c.hair_style == "short" and not c.hat:
        crown = HEAD_CENTRE + Vector((0, 0.03, rz))
        for yaw, lean, length in ((10, 68, 0.13), (-65, 62, 0.11), (80, 66, 0.10), (175, 60, 0.08)):
            y, l = math.radians(yaw), math.radians(lean)
            way = Vector((math.sin(y) * math.sin(l), math.cos(y) * math.sin(l), math.cos(l)))
            m.tube(
                [
                    (crown - way * 0.01, 0.046, 0.034, on, c.hair),
                    (crown + way * length * 0.6, 0.032, 0.024, on, c.hair),
                    (crown + way * length, 0.004, 0.004, on, c.hair),
                ],
                7,
            )
    if c.hair_style == "buns":
        for sign in (1, -1):
            at = HEAD_CENTRE + Vector((0.16 * sign, 0.03, 0.2))
            m.ellipsoid(at, (0.075, 0.075, 0.07), on, c.hair, 12, 8)
            m.ellipsoid(at - Vector((0.028 * sign, 0, 0.035)), (0.062, 0.062, 0.03), on, c.trim, 12, 6)
    if c.hair_style == "bun":  # a big round bun high at the back, with a band round its foot
        at = HEAD_CENTRE + Vector((0, 0.12, 0.2))
        m.ellipsoid(at, (0.11, 0.1, 0.09), on, c.hair, 14, 9)
        m.ellipsoid(at - Vector((0, 0.01, 0.065)), (0.098, 0.09, 0.022), on, c.trim, 14, 4)
    if c.hair_style == "topknot":
        at = HEAD_CENTRE + Vector((0, 0.02, 0.235))
        m.ellipsoid(at, (0.078, 0.078, 0.052), on, c.hair, 12, 8)
        m.ellipsoid(at - Vector((0, 0, 0.034)), (0.07, 0.07, 0.02), on, c.trim, 12, 4)
    if c.hair_style == "ponytail":
        start = HEAD_CENTRE + Vector((0, 0.2, 0.1))
        m.ellipsoid(start, (0.05, 0.05, 0.04), on, c.trim, 10, 4)
        m.tube(
            [
                (start, 0.05, 0.05, on, c.hair),
                (start + Vector((0, 0.07, -0.04)), 0.058, 0.058, on, c.hair),
                (start + Vector((0, 0.11, -0.15)), 0.046, 0.046, on, c.hair),
                (start + Vector((0, 0.10, -0.27)), 0.016, 0.016, on, c.hair),
            ],
            8,
        )
    if c.hair_style == "pigtails":
        for sign in (1, -1):
            top = HEAD_CENTRE + Vector((0.235 * sign, 0.03, 0.05))
            m.ellipsoid(top, (0.036, 0.036, 0.03), on, c.trim, 8, 4)
            m.tube(
                [
                    (top, 0.04, 0.04, on, c.hair),
                    (top + Vector((0.035 * sign, 0, -0.06)), 0.058, 0.058, on, c.hair),
                    (top + Vector((0.04 * sign, 0, -0.16)), 0.034, 0.034, on, c.hair),
                    (top + Vector((0.035 * sign, 0, -0.22)), 0.008, 0.008, on, c.hair),
                ],
                8,
            )


def _hat(m, c):
    """A round cap with a band and a knob, tipped back so the fringe shows."""
    on = {"head": 1}
    tip = Quaternion((1, 0, 0), math.radians(-13))
    sides = m.count(20, 10)

    def ring(polar, lift):
        points = []
        for k in range(1 if polar == 0 else sides):
            y, p = 2 * math.pi * k / sides, math.radians(polar)
            ray = tip @ Vector((math.sin(y) * math.sin(p), -math.cos(y) * math.sin(p), math.cos(p)))
            points.append(HEAD_CENTRE + Vector([ray[i] * (HEAD_RADII[i] + lift * (1, 1, 0.8)[i]) for i in range(3)]))
        return points

    m.surface([ring(0, 0.038), ring(22, 0.040), ring(44, 0.043), ring(60, 0.044)], on, c.shirt)
    m.surface([ring(56, 0.040), ring(57, 0.054), ring(67, 0.052), ring(68, 0.015)], on, c.trim)
    knob = ring(0, 0.038)[0] + Vector((0, 0, 0.004))
    m.ellipsoid(knob, (0.034, 0.034, 0.022), on, c.trim, 10, 5)


def _headband(m, c):
    """A band across the forehead, tied at the back with a knot and two tails."""
    on = {"head": 1}
    tip = Quaternion((1, 0, 0), math.radians(-8))
    sides = m.count(20, 10)

    def ring(polar, lift):
        points = []
        for k in range(sides):
            y, p = 2 * math.pi * k / sides, math.radians(polar)
            ray = tip @ Vector((math.sin(y) * math.sin(p), -math.cos(y) * math.sin(p), math.cos(p)))
            points.append(HEAD_CENTRE + Vector([ray[i] * (HEAD_RADII[i] + lift * (1, 1, 0.8)[i]) for i in range(3)]))
        return points

    m.surface([ring(62, 0.022), ring(62.5, 0.038), ring(73, 0.038), ring(73.5, 0.022)], on, c.headband)
    knot = HEAD_CENTRE + tip @ Vector((0, 0.268, 0.075))
    m.ellipsoid(knot, (0.032, 0.026, 0.03), on, c.headband, 8, 5)
    for sign in (1, -1):
        m.tube(
            [
                (knot, 0.016, 0.016, on, c.headband),
                (knot + Vector((0.05 * sign, 0.04, -0.06)), 0.013, 0.013, on, c.headband),
                (knot + Vector((0.09 * sign, 0.06, -0.15)), 0.006, 0.006, on, c.headband),
            ],
            6,
        )


def _sash(m, c):
    """A wide sash round the waist, over the shirt, knotted at the left hip with two hanging ends."""
    low = {"spine": 1, "hips": 1}
    m.tube(
        [
            ((0, 0, 0.250), 0.178, 0.150, {"hips": 1}, c.sash),
            ((0, 0, 0.262), 0.186, 0.157, low, c.sash),
            ((0, 0, 0.292), 0.187, 0.158, low, c.sash),
            ((0, 0, 0.304), 0.178, 0.150, {"spine": 1}, c.sash),
        ],
        18,
        caps=(False, False),
    )
    knot = Vector((0.115, -0.150, 0.277))
    m.ellipsoid(knot, (0.034, 0.026, 0.030), {"hips": 1}, c.sash, 8, 5)
    for end in ((0.150, -0.146, 0.130), (0.095, -0.162, 0.150)):
        m.tube(
            [(knot, 0.020, 0.016, {"hips": 1}, c.sash), ((knot + Vector(end)) / 2, 0.020, 0.012, {"hips": 1}, c.sash), (Vector(end), 0.012, 0.008, {"hips": 1}, c.sash)],
            6,
        )


def _body(m, c):
    hips, low, mid, chest = {"hips": 1}, {"hips": 1, "spine": 1}, {"spine": 1, "chest": 1}, {"chest": 1}
    # seat of the shorts
    m.ellipsoid((0, 0, 0.225), (0.145, 0.118, 0.075), hips, c.bottoms, 16, 8)
    # shirt, hem to neck
    m.tube(
        [
            ((0, 0, 0.222), 0.135, 0.108, hips, c.trim),
            ((0, 0, 0.215), 0.168, 0.138, hips, c.trim),
            ((0, 0, 0.240), 0.171, 0.141, hips, c.shirt),
            ((0, 0, 0.300), 0.172, 0.145, low, c.shirt),
            ((0, 0, 0.370), 0.168, 0.142, {"spine": 1}, c.shirt),
            ((0, 0, 0.440), 0.160, 0.133, mid, c.shirt),
            ((0, 0, 0.510), 0.146, 0.120, chest, c.shirt),
            ((0, 0, 0.560), 0.118, 0.100, chest, c.shirt),
            ((0, 0, 0.590), 0.080, 0.075, chest, c.shirt),
        ],
        18,
    )
    # stand-up collar and buttons
    m.tube(
        [
            ((0, 0, 0.572), 0.102, 0.092, chest, c.trim),
            ((0, 0, 0.612), 0.094, 0.086, {"chest": 1, "neck": 1}, c.trim),
            ((0, 0, 0.616), 0.070, 0.064, {"neck": 1}, c.trim),
        ],
        14,
    )
    for z, y, on in ((0.49, -0.126, chest), (0.41, -0.139, {"spine": 1}), (0.33, -0.146, low)):
        m.ellipsoid((0, y, z), (0.032, 0.008, 0.009), on, c.trim, 8, 4)
        m.ellipsoid((0, y - 0.004, z), (0.013, 0.010, 0.014), on, c.trim, 8, 4)
    if c.back == "orange":
        _orange(m)


def _orange(m):
    """A mandarin orange with two leaves."""
    on = {"spine": 1, "chest": 1}
    tilt = Quaternion((1, 0, 0), math.radians(7))
    m.ellipsoid((0, 0.132, 0.408), (0.068, 0.026, 0.058), on, "amber_light", 16, 6, tilt)
    for sign in (1, -1):
        leaf = tilt @ Quaternion((0, 1, 0), math.radians(-24 * sign))
        m.ellipsoid((0.029 * sign, 0.138, 0.474), (0.036, 0.011, 0.016), on, "jade", 6, 4, leaf)


def _arm(m, c, side, sign):
    mirror = Vector((sign, 1, 1))
    shoulder, along = SHOULDER * mirror, ARM_DIRECTION * mirror
    upper, lower, hand = f"upper_arm_{side}", f"lower_arm_{side}", f"hand_{side}"

    def ring(at, radius, weights, swatch):
        return (shoulder + along * at, radius, radius, weights, swatch)

    m.tube(
        [
            ring(-0.045, 0.030, {"chest": 1, upper: 1}, c.shirt),
            ring(-0.020, 0.058, {"chest": 1, upper: 2}, c.shirt),
            ring(0.030, 0.064, {upper: 1}, c.shirt),
            ring(0.085, 0.063, {upper: 1}, c.shirt),
            ring(0.115, 0.064, {upper: 3, lower: 1}, c.trim),
            ring(0.135, 0.064, {upper: 1, lower: 1}, c.trim),
            ring(0.139, 0.040, {upper: 1, lower: 1}, c.skin),
            ring(0.165, 0.040, {upper: 1, lower: 4}, c.skin),
            ring(0.205, 0.039, {lower: 1}, c.skin),
            ring(0.255, 0.037, {lower: 1}, c.skin),
        ],
        12,
    )
    palm = shoulder + along * (UPPER_ARM + LOWER_ARM + PALM)
    m.ellipsoid(palm, (0.046, 0.050, 0.054), {hand: 1}, c.skin, 10, 8)
    m.ellipsoid(palm + Vector((-0.02 * sign, -0.044, 0.008)), (0.018, 0.026, 0.020), {hand: 1}, c.skin, 8, 6)


def _leg(m, c, side, sign):
    x = HIP_X * sign
    upper, lower, foot = f"upper_leg_{side}", f"lower_leg_{side}", f"foot_{side}"
    shin = c.bottoms if c.long_trousers else c.skin
    r = 0.060 if c.long_trousers else 0.047
    m.tube(
        [
            ((x, 0, 0.255), 0.060, 0.070, {"hips": 1}, c.bottoms),
            ((x, 0, 0.225), 0.076, 0.084, {"hips": 1, upper: 1}, c.bottoms),
            ((x, 0, 0.180), 0.077, 0.082, {upper: 1}, c.bottoms),
            ((x, 0, 0.135), 0.076, 0.080, {upper: 1, lower: 1}, c.bottoms),
            ((x, 0, 0.122), 0.074, 0.078, {upper: 1, lower: 2}, c.bottoms),
            ((x, 0, 0.122), r, r, {upper: 1, lower: 2}, shin),
            ((x, 0, 0.085), r, r, {lower: 1}, shin),
            ((x, 0, 0.040), r * 0.95, r * 0.95, {lower: 1, foot: 1}, shin),
        ],
        12,
        caps=(True, True),
    )
    # shoe: rounded upper on a flat sole
    on = {foot: 1}
    m.tube(
        [
            ((x, -0.026, 0.000), 0.054, 0.086, on, c.soles),
            ((x, -0.026, 0.016), 0.061, 0.094, on, c.shoes),
            ((x, -0.024, 0.040), 0.060, 0.091, on, c.shoes),
            ((x, -0.014, 0.062), 0.052, 0.072, on, c.shoes),
            ((x, 0.002, 0.076), 0.040, 0.044, on, c.shoes),
        ],
        14,
        upright=True,
    )


# --- Things held and worn. Props are built upright in their own frame: x left, y back, z up,
# origin in the palm. `Pose.prop` then keeps them at the angle you ask for. ---


def _apron(m, c):
    """A bib apron that follows the front of the shirt from the chest to the knees, wider at the bottom,
    with a neck strap and a tie round the waist."""
    chest, both, spine, low, hips = {"chest": 1}, {"spine": 1, "chest": 1}, {"spine": 1}, {"spine": 1, "hips": 1}, {"hips": 1}
    # (height, half depth, half width of the body there, half width of the apron, bone weights)
    profile = [
        (0.505, 0.130, 0.147, 0.072, chest),
        (0.470, 0.136, 0.158, 0.082, both),
        (0.420, 0.146, 0.169, 0.094, spine),
        (0.360, 0.152, 0.176, 0.106, spine),
        (0.300, 0.155, 0.180, 0.118, low),
        (0.250, 0.153, 0.180, 0.128, hips),
        (0.215, 0.148, 0.176, 0.134, hips),
        (0.180, 0.142, 0.172, 0.140, hips),
        (0.140, 0.134, 0.168, 0.148, hips),
    ]
    n = m.count(10, 6)
    rings, weights = [], []
    for z, ry, rx, hw, on in profile:
        ring = []
        for k in range(n + 1):
            x = hw * (2 * k / n - 1)
            ring.append(Vector((x, -ry * math.sqrt(max(0.0, 1 - (x / rx) ** 2)), z)))
        # the back of the loop is a thin lining behind the front, out of sight
        edge = ring[0]
        ring += [Vector((hw * 0.92, edge.y + 0.03, z)), Vector((-hw * 0.92, edge.y + 0.03, z))]
        rings.append(ring)
        weights.append(on)
    m._add(list(reversed(rings)), list(reversed(weights)), [SWATCH[c.apron]] * len(rings), False, False)
    # lower hem and pocket
    m.ellipsoid((0, -0.150, 0.275), (0.060, 0.012, 0.036), low, c.trim, 10, 4)
    # tie round the waist, over the apron
    m.tube(
        [((0, 0, 0.262), 0.184, 0.162, low, "deep_red"), ((0, 0, 0.286), 0.184, 0.162, low, "deep_red")],
        18,
        caps=(False, False),
    )
    # neck strap: from the top corners of the bib over the shoulders to the back
    for sign in (1, -1):
        way = [(0.064, -0.126, 0.500), (0.080, -0.096, 0.566), (0.080, -0.010, 0.588), (0.066, 0.070, 0.540)]
        for p, q in zip(way, way[1:]):
            m.tube(
                [((p[0] * sign, p[1], p[2]), 0.007, 0.007, chest, c.apron), ((q[0] * sign, q[1], q[2]), 0.007, 0.007, chest, c.apron)],
                5,
            )


def _pinwheel(m):
    m.tube(
        [((0, 0, -0.09), 0.011, 0.011, {}, "wood_brown"), ((0, 0, 0.30), 0.011, 0.011, {}, "wood_brown")],
        6,
    )
    hub = Vector((0, -0.012, 0.30))
    for k, swatch in enumerate(("lantern_red", "gold", "jade", "amber_light")):
        angle = math.radians(90 * k + 25)
        out = Vector((math.sin(angle), 0, math.cos(angle)))
        side = Vector((out.z, 0, -out.x))
        petal = Quaternion((0, 1, 0), angle) @ Quaternion((0, 0, 1), math.radians(-18))
        m.ellipsoid(hub + out * 0.062 + side * 0.018, (0.036, 0.006, 0.064), {}, swatch, 10, 6, petal)
    m.ellipsoid(hub + Vector((0, -0.01, 0)), (0.019, 0.015, 0.019), {}, "gold", 8, 6)


def _lantern(m):
    m.tube(
        [((0, 0, -0.09), 0.011, 0.011, {}, "wood_brown"), ((0, 0, 0.19), 0.011, 0.011, {}, "wood_brown")],
        6,
    )
    m.ellipsoid((0, 0, 0.29), (0.092, 0.092, 0.088), {}, "lantern_red", 14, 8)
    m.ellipsoid((0, 0, 0.372), (0.05, 0.05, 0.016), {}, "gold", 12, 4)
    m.ellipsoid((0, 0, 0.206), (0.05, 0.05, 0.016), {}, "gold", 12, 4)
    m.ellipsoid((0, 0, 0.395), (0.016, 0.016, 0.016), {}, "gold", 8, 4)
    m.ellipsoid((0, 0, 0.29), (0.096, 0.096, 0.016), {}, "gold", 14, 4)


def _ladle(m):
    """A long handle with a round bowl at the end. The bowl opens towards -y, which is up once the handle points forward."""
    m.tube(
        [
            ((0, 0, 0.07), 0.014, 0.014, {}, "wood_brown"),
            ((0, 0, -0.10), 0.012, 0.012, {}, "wood_brown"),
            ((0, 0, -0.13), 0.010, 0.010, {}, "roof_slate"),
            ((0, 0, -0.16), 0.010, 0.010, {}, "roof_slate"),
        ],
        7,
    )
    m.ellipsoid((0, 0, -0.210), (0.058, 0.040, 0.058), {}, "roof_slate", 12, 7)
    m.ellipsoid((0, -0.027, -0.210), (0.047, 0.013, 0.047), {}, "cloth_dark", 10, 4)


def _fan(m):
    """An open fan, flat to the front, with a gold edge, a medallion and a red ribbon hanging from the handle."""
    m.tube([((0, 0, -0.06), 0.012, 0.012, {}, "wood_brown"), ((0, 0, 0.08), 0.012, 0.012, {}, "wood_brown")], 6)
    m.ellipsoid((0, 0.007, 0.190), (0.150, 0.006, 0.130), {}, "gold", 14, 7)
    m.ellipsoid((0, 0, 0.190), (0.132, 0.008, 0.112), {}, "lantern_red", 14, 7)
    m.ellipsoid((0, -0.006, 0.150), (0.036, 0.007, 0.036), {}, "gold", 8, 5)
    m.tube(
        [
            ((0, 0, -0.05), 0.012, 0.010, {}, "lantern_red"),
            ((0.03, 0.02, -0.13), 0.011, 0.008, {}, "lantern_red"),
            ((-0.01, 0.03, -0.22), 0.009, 0.006, {}, "lantern_red"),
            ((0.02, 0.03, -0.30), 0.004, 0.003, {}, "lantern_red"),
        ],
        5,
    )


PROPS = {"pinwheel": _pinwheel, "lantern": _lantern, "ladle": _ladle, "fan": _fan}


def _held(m, c):
    grip = (SHOULDER + ARM_DIRECTION * (UPPER_ARM + LOWER_ARM + PALM)) * Vector((-1, 1, 1))
    matrix = Matrix.Translation(grip) @ Matrix.Rotation(math.radians(90), 4, "X")
    with m.placed(matrix, lambda weights: {"hand_R": 1}):
        PROPS[c.holds](m)


def build_character(c, material):
    """Make the mesh, the skeleton and the hand socket. Returns (armature, mesh object)."""
    scale = c.height / BASE_HEIGHT
    at = Vector((c.at, 0, 0))
    m = MeshBuilder(scale, c.detail, at)
    _head(m, c)
    _hair(m, c)
    if c.hat:
        _hat(m, c)
    if c.headband != "none":
        _headband(m, c)
    _body(m, c)
    for side, sign in (("L", 1), ("R", -1)):
        _arm(m, c, side, sign)
        _leg(m, c, side, sign)
    if c.sash != "none":
        _sash(m, c)
    if c.apron != "none":
        _apron(m, c)
    if c.holds != "none":
        _held(m, c)
    body = m.build(f"{c.name}_mesh", [material])
    for group in body.vertex_groups:
        group.name = c.prefix + group.name

    armature = bpy.data.objects.new(c.name, bpy.data.armatures.new(c.name))
    bpy.context.collection.objects.link(armature)
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, head, tail) in _bones().items():
        bone = armature.data.edit_bones.new(c.prefix + name)
        bone.head, bone.tail = Vector(head) * scale + at, Vector(tail) * scale + at
        if parent:
            bone.parent = armature.data.edit_bones[c.prefix + parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for bone in armature.pose.bones:
        bone.rotation_mode = "QUATERNION"

    armature["prefix"] = c.prefix
    armature["at"] = c.at
    body.parent = armature
    body.modifiers.new("skeleton", "ARMATURE").object = armature
    if c.prefix:
        return armature, body  # the hand socket belongs to the first person in a file

    # A prop standing upright on its own points forward when the arm hangs, so it
    # points up once the forearm is raised.
    socket = bpy.data.objects.new("socket_hand_R", None)
    bpy.context.collection.objects.link(socket)
    socket.parent, socket.parent_type, socket.parent_bone = armature, "BONE", "hand_R"
    bpy.context.view_layer.update()
    grip = (SHOULDER + ARM_DIRECTION * (UPPER_ARM + LOWER_ARM + PALM)) * Vector((-1, 1, 1)) * scale + at
    socket.matrix_world = Matrix.Translation(grip) @ Matrix.Rotation(math.radians(90), 4, "X")
    return armature, body


class Pose:
    """One frame. Angles in degrees, about the person's own axes, on top of the parent bone's:

    pitch: + tips the top forward, so a hanging limb swings back; - swings it forward
    roll:  + tips the top to the person's left, so a hanging limb swings right
    yaw:   + turns to the person's left
    """

    def __init__(self):
        self.turns = {}  # bone -> (pitch, roll, yaw) in degrees, or a Quaternion
        self.prop = None  # (pitch, roll) of the thing in the right hand, from upright, whatever the arm does
        self.forward = self.left = self.up = 0.0  # metres the hips move, for a 1.1 m person

    def mixed(self, other, k):
        """The pose `k` of the way from this one (k = 0) to `other` (k = 1)."""
        out = Pose()
        for bone in BONES:
            a = _quaternion(self.turns.get(bone, (0, 0, 0)))
            b = _quaternion(other.turns.get(bone, (0, 0, 0)))
            out.turns[bone] = a.slerp(b if a.dot(b) >= 0 else -b, k)
        if self.prop and other.prop:
            out.prop = tuple(x + (y - x) * k for x, y in zip(self.prop, other.prop))
        else:
            out.prop = other.prop if k > 0.5 else self.prop
        out.forward, out.left, out.up = (x + (y - x) * k for x, y in zip((self.forward, self.left, self.up), (other.forward, other.left, other.up)))
        return out

    def turn(self, bone, pitch=0.0, roll=0.0, yaw=0.0):
        if bone not in BONES:
            raise KeyError(bone)
        self.turns[bone] = (pitch, roll, yaw)

    def arm(self, side, swing=0.0, out=0.0, twist=0.0, elbow=0.0, inward=0.0):
        """swing: forward; out: away from the body; elbow: bend; inward: forearm across the chest."""
        s = 1 if side == "L" else -1
        self.turn(f"upper_arm_{side}", -swing, -out * s, -twist * s)
        self.turn(f"lower_arm_{side}", -elbow, 0, -inward * s)

    def reach(self, side, left, forward, up, elbow_out=0.6, elbow_back=0.3):
        """Put the palm at a point, measured with the chest upright, and bend the elbow to suit."""
        mirror = Vector((1 if side == "L" else -1, 1, 1))
        shoulder, rest = SHOULDER * mirror, ARM_DIRECTION * mirror
        way = Vector((left, -forward, up)) - shoulder
        a, b = UPPER_ARM, LOWER_ARM + PALM
        far = min(way.length, (a + b) * 0.995)
        way.normalize()
        along = (a * a - b * b + far * far) / (2 * far)
        hint = Vector((elbow_out * mirror.x, elbow_back, -1))
        bend = (hint - way * hint.dot(way)).normalized()
        elbow = way * along + bend * math.sqrt(max(0, a * a - along * along))
        upper = rest.rotation_difference(elbow)
        lower = rest.rotation_difference(way * far - elbow)
        self.turns[f"upper_arm_{side}"] = upper
        self.turns[f"lower_arm_{side}"] = upper.inverted() @ lower

    def leg(self, side, swing=0.0, knee=0.0, foot=0.0, out=0.0):
        s = 1 if side == "L" else -1
        self.turn(f"upper_leg_{side}", -swing, -out * s)
        self.turn(f"lower_leg_{side}", knee)
        self.turn(f"foot_{side}", foot)


def _quaternion(turn):
    if isinstance(turn, Quaternion):
        return turn
    pitch, roll, yaw = (math.radians(a) for a in turn)
    return Quaternion((0, 0, 1), yaw) @ Quaternion((0, 1, 0), roll) @ Quaternion((1, 0, 0), pitch)


def _apply(armature, pose, scale):
    prefix = armature["prefix"]
    turns = {name: _quaternion(pose.turns.get(name, (0, 0, 0))) for name in BONES}
    if pose.prop:
        arm = Quaternion()
        for name in ("hips", "spine", "chest", "upper_arm_R", "lower_arm_R"):
            arm = arm @ turns[name]
        # the socket is turned 90 degrees about X in the rest pose
        wanted = _quaternion((*pose.prop, 0)) @ Quaternion((1, 0, 0), math.radians(-90))
        turns["hand_R"] = arm.inverted() @ wanted
    for bone in armature.pose.bones:
        rest = bone.bone.matrix_local.to_quaternion()
        name = bone.name.removeprefix(prefix)
        bone.rotation_quaternion = rest.inverted() @ turns[name] @ rest
        if name == "hips":
            bone.location = rest.inverted() @ (Vector((pose.left, -pose.forward, pose.up)) * scale)


def _lowest(body):
    evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    low = min(v.co.z for v in mesh.vertices)
    evaluated.to_mesh_clear()
    return low


def stand(armature, body, pose, height):
    """Pose the model, on the ground; `pose.up` lifts it from there."""
    scale = height / BASE_HEIGHT
    lift, pose.up = pose.up, 0.0
    _apply(armature, pose, scale)
    bpy.context.view_layer.update()
    pose.up = lift - _lowest(body) / scale
    _apply(armature, pose, scale)


def _key(armature, frame, last):
    """Key the pose as it is now. `last` remembers the previous frame's turns, to keep them from flipping."""
    for bone in armature.pose.bones:
        q = bone.rotation_quaternion
        if bone.name in last and last[bone.name].dot(q) < 0:
            bone.rotation_quaternion = -q
        last[bone.name] = bone.rotation_quaternion.copy()
        bone.keyframe_insert("rotation_quaternion", frame=frame)
    armature.pose.bones[armature["prefix"] + "hips"].keyframe_insert("location", frame=frame)


def _start_clip(armature, name):
    armature.animation_data_create()
    action = bpy.data.actions.new(name)
    armature.animation_data.action = action


def _finish_clip(armature, name):
    action = armature.animation_data.action
    armature.animation_data.action = None
    track = armature.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, action)
    strip.name = name
    track.mute = True


def add_clip(armature, body, name, frames, pose_at, height):
    """Key every frame of a clip. `pose_at(t)` returns the Pose at t = 0..1.

    The body is set on the ground each frame, and `pose.up` lifts it from there.
    """
    _start_clip(armature, name)
    last = {}
    for frame in range(frames + 1):
        stand(armature, body, pose_at(frame / frames), height)
        _key(armature, frame, last)
    _finish_clip(armature, name)


def palm(armature, side, height):
    """Where the middle of a palm is now, in metres."""
    scale = height / BASE_HEIGHT
    mirror = Vector((1 if side == "L" else -1, 1, 1))
    rest = (SHOULDER + ARM_DIRECTION * (UPPER_ARM + LOWER_ARM + PALM)) * mirror * scale + Vector((armature["at"], 0, 0))
    bone = armature.pose.bones[f"{armature['prefix']}hand_{side}"]
    return armature.matrix_world @ (bone.matrix @ (bone.bone.matrix_local.inverted() @ rest))


def hold_at(armature, body, pose, height, side, target):
    """Set the arm of `pose` so the palm lands on `target` (metres, in the world), and pose the body that way."""
    scale = height / BASE_HEIGHT
    left, forward, up = (target.x - armature["at"]) / scale, -target.y / scale, target.z / scale
    lift = pose.up
    for _ in range(8):
        pose.reach(side, left, forward, up)
        pose.up = lift
        stand(armature, body, pose, height)
        bpy.context.view_layer.update()
        miss = (target - palm(armature, side, height)) / scale
        if miss.length < 1e-4:
            break
        left, forward, up = left + miss.x, forward - miss.y, up + miss.z


def add_pair_clip(first, second, name, frames, first_at, second_at, hands):
    """Key one clip on two people who hold hands. Each of `first` and `second` is (armature, body, height).

    `second_at(t)` is a Pose with the arm that holds already set; `first_at(t)` is a Pose without that arm:
    its hand is put wherever the second person's palm is. `hands` = (side of the first, side of the second).
    Returns the largest distance between the two palms, in metres.
    """
    (a, a_body, a_height), (b, b_body, b_height) = first, second
    for armature in (a, b):
        _start_clip(armature, name)
    last_a, last_b = {}, {}
    worst = 0.0
    for frame in range(frames + 1):
        t = frame / frames
        stand(b, b_body, second_at(t), b_height)
        bpy.context.view_layer.update()
        target = palm(b, hands[1], b_height)
        pose = first_at(t)
        hold_at(a, a_body, pose, a_height, hands[0], target)
        bpy.context.view_layer.update()
        worst = max(worst, (palm(a, hands[0], a_height) - palm(b, hands[1], b_height)).length)
        _key(a, frame, last_a)
        _key(b, frame, last_b)
    for armature in (a, b):
        _finish_clip(armature, name)
    return worst


def show_clip(armature, name, frame):
    """Pose the model as it is at one frame of a clip (None: the rest pose)."""
    for track in armature.animation_data.nla_tracks:
        track.mute = track.name != name
    if name is None:
        _apply(armature, Pose(), 1)
    bpy.context.scene.frame_set(frame)


def blend(t, *keys):
    """Smooth values through `keys`: (time, value) pairs in time order."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            s = (t - t0) / (t1 - t0)
            return v0 + (v1 - v0) * s * s * (3 - 2 * s)
    return keys[-1][1]


def seconds(s):
    return round(s * FPS)


def bone_layout():
    """name -> (parent, head, tail) of the 18 human bones, for a 1.1 m person standing at the origin."""
    return _bones()


def turn_quaternion(turn):
    """A (pitch, roll, yaw) in degrees, or a Quaternion, as a Quaternion."""
    return _quaternion(turn)
