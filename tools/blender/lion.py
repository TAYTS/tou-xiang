"""A southern lion dance pair. Each lion is danced by two people whose skeletons drive it.

Per lion X (a at +x, b at -x): X_front_* (the front performer, arms up, holding the head), X_back_* (bent
forward behind, back forming the lion's back), and the costume bones X_head, X_jaw, X_eyelids, X_tail.
Only the performers' legs are modelled; the body cloth and the head hide everything else. Blender axes: the lions
face -Y, up is +Z, the lions' left is +X.
"""

import math
from collections import defaultdict
from dataclasses import dataclass

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

from chibi import HAND, LOWER_ARM, SHOULDER, UPPER_ARM, Pose, bone_layout, turn_quaternion
from common import SWATCH, MeshBuilder

LANE = 1.4
YF, YB = -0.40, 0.28  # where the front and back performers stand along the lion (- is forward)
BEND = 70.0  # degrees the back performer is bent forward at the waist
LEG_X = 0.21  # the legs stand wide apart
LEG_LIFT = 0.10  # the lions' performers have longer legs: everything above the knees is this much higher
HEAD_C = Vector((0, YF - 0.14, 0.95))  # middle of the lion's head
HEAD_PIVOT = Vector((0, YF - 0.02, 0.78))
EYE = Vector((0.15, -0.235, 0.04))  # an eye, in the head's frame
LIONS = {"a": 0.7, "b": -0.7}  # x of each lion's middle

CREAM, WHITE = "wall_cream", "steam_white"
LOOKS = {
    "a": dict(cloth="lantern_red", edge="gold", band="gold", horn="gold", rings="lantern_red", ears="lantern_red", balls="gold", ring="gold"),
    "b": dict(cloth="gold", edge="lantern_red", band="lantern_red", horn="gold", rings="lantern_red", ears="lantern_red", balls="lantern_red", ring="lantern_red"),
}
TRIANGLES = {}  # lion -> {"head": n, "body": n, "legs": n}, filled by build_lion_mesh


# --- Skeleton ---


def _performer_bones(kind):
    """name -> (parent, head, tail) for one performer standing at the origin, already in the dance stance."""
    bones = {name: (parent, Vector(h), Vector(t)) for name, (parent, h, t) in bone_layout().items()}
    stretch = (0.23 + LEG_LIFT) / 0.23
    for name, (parent, h, t) in list(bones.items()):
        if name == "root":
            continue
        if "leg" in name or name.startswith("foot"):
            h, t = Vector((h.x, h.y, h.z * stretch)), Vector((t.x, t.y, t.z * stretch))
        else:
            h, t = h + Vector((0, 0, LEG_LIFT)), t + Vector((0, 0, LEG_LIFT))
        bones[name] = (parent, h, t)
    for side, sign in (("L", 1), ("R", -1)):
        for part in ("upper_leg", "lower_leg", "foot"):
            parent, h, t = bones[f"{part}_{side}"]
            bones[f"{part}_{side}"] = (parent, Vector((sign * LEG_X, h.y, h.z)), Vector((sign * LEG_X, t.y, t.z)))
    pivot = Vector((0, 0, 0.31 + LEG_LIFT))
    turn = Matrix.Rotation(math.radians(BEND), 3, "X")
    if kind == "back":
        for name in ("spine", "chest", "neck", "head"):
            parent, h, t = bones[name]
            bones[name] = (parent, pivot + turn @ (h - pivot), pivot + turn @ (t - pivot))
    for side, sign in (("L", 1), ("R", -1)):
        shoulder = SHOULDER * Vector((sign, 1, 1)) + Vector((0, 0, LEG_LIFT))
        if kind == "front":
            upper = Vector((0.10 * sign, -0.05, 1)).normalized()
            lower = Vector((0.04 * sign, -0.12, 1)).normalized()
        else:
            shoulder = pivot + turn @ (shoulder - pivot)
            upper = Vector((0.12 * sign, -0.9, -0.3)).normalized()
            lower = Vector((0.05 * sign, -0.95, -0.15)).normalized()
        elbow = shoulder + upper * UPPER_ARM
        wrist = elbow + lower * LOWER_ARM
        bones[f"upper_arm_{side}"] = ("chest", shoulder, elbow)
        bones[f"lower_arm_{side}"] = (f"upper_arm_{side}", elbow, wrist)
        bones[f"hand_{side}"] = (f"lower_arm_{side}", wrist, wrist + lower * HAND)
    return bones


def skeleton():
    """[(name, parent, head, tail)] of all 81 bones, parents first."""
    out = [("root", None, Vector((0, 0, 0)), Vector((0, 0, 0.08)))]
    for lion, lx in LIONS.items():
        for kind, y in (("front", YF), ("back", YB)):
            at = Vector((lx, y, 0))
            prefix = f"{lion}_{kind}_"
            for name, (parent, h, t) in _performer_bones(kind).items():
                out.append((prefix + name, "root" if parent is None else prefix + parent, h + at, t + at))
        centre = Vector((lx, 0, 0))
        eye = HEAD_C + Vector((0, EYE.y, EYE.z))
        out += [
            (f"{lion}_head", f"{lion}_front_chest", HEAD_PIVOT + centre, HEAD_C + centre),
            (f"{lion}_jaw", f"{lion}_head", HEAD_C + Vector((0, -0.02, -0.2)) + centre, HEAD_C + Vector((0, -0.28, -0.26)) + centre),
            (f"{lion}_eyelids", f"{lion}_head", eye + centre, eye + Vector((0, 0, 0.06)) + centre),
            (f"{lion}_tail", f"{lion}_back_hips", Vector((0, YB + 0.38, 0.52)) + centre, Vector((0, YB + 0.50, 0.68)) + centre),
        ]
    return out


def build_armature():
    armature = bpy.data.objects.new("lions", bpy.data.armatures.new("lions"))
    bpy.context.collection.objects.link(armature)
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    layout = skeleton()
    for name, _, head, tail in layout:
        bone = armature.data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
    for name, parent, _, _ in layout:
        if parent:
            armature.data.edit_bones[name].parent = armature.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for bone in armature.pose.bones:
        bone.rotation_mode = "QUATERNION"
    return armature


# --- Mesh ---


class LionMesh(MeshBuilder):
    """MeshBuilder with free-form patches and tubes that carry a bone weight on every point."""

    def _point(self, p):
        p = Vector(p)
        if self._matrix is not None:
            p = self._matrix @ p
        return tuple(p * self.scale + self.origin)

    def patch(self, rows, weights, swatch_of, outward, wrap=True):
        """Join rows of points into quads. `weights[i][k]` are the bone weights of rows[i][k]; `swatch_of(i, k)` names the
        colour of the quad after row i at column k. A one-point row is a tip. Faces turn to point along `outward(point)`.
        `wrap` joins the end of each row to its start.
        """
        rows = [[Vector(p) for p in row] for row in rows]
        index = []
        for row, row_weights in zip(rows, weights):
            index.append(list(range(len(self.verts), len(self.verts) + len(row))))
            for p, w in zip(row, row_weights):
                self.verts.append(self._point(p))
                self.weights.append(w)
        for i in range(len(rows) - 1):
            n = max(len(rows[i]), len(rows[i + 1]))
            for k in range(n if wrap else n - 1):
                j = (k + 1) % n
                if len(rows[i]) == 1:
                    corners = [(i, 0), (i + 1, k), (i + 1, j)]
                elif len(rows[i + 1]) == 1:
                    corners = [(i, k), (i, j), (i + 1, 0)]
                else:
                    corners = [(i, k), (i, j), (i + 1, j), (i + 1, k)]
                ids = [index[r][c] for r, c in corners]
                pts = [rows[r][c] for r, c in corners]
                normal = Vector()
                for p, q in zip(pts[1:], pts[2:]):
                    normal += (p - pts[0]).cross(q - pts[0])
                if normal.dot(outward(sum(pts, Vector()) / len(pts))) < 0:
                    ids.reverse()
                self.faces.append(tuple(ids))
                self.swatches.append(SWATCH[swatch_of(i, k)])
                self.materials.append(0)
        return index

    def path(self, centres, up, radii, weights, swatch, sides=8, caps=(True, True)):
        """A round tube along a curve. `up[i]` is a direction that is not along the curve; `swatch` is one colour or one per ring."""
        n = len(centres)
        rings = []
        for i, (c, hint, r) in enumerate(zip(centres, up, radii)):
            along = (centres[min(i + 1, n - 1)] - centres[max(i - 1, 0)]).normalized()
            u = (hint - along * hint.dot(along)).normalized()
            v = along.cross(u)
            rings.append([c + (u * math.cos(a) + v * math.sin(a)) * r for a in (2 * math.pi * k / sides for k in range(sides))])
        swatches = [SWATCH[swatch]] * n if isinstance(swatch, str) else [SWATCH[s] for s in swatch]
        self._add(rings, [weights] * n, swatches, *caps)


def _clamp(x, low=0.0, high=1.0):
    return max(low, min(high, x))


def _interp(table, y):
    if y <= table[0][0]:
        return table[0][1]
    for (y0, v0), (y1, v1) in zip(table, table[1:]):
        if y <= y1:
            k = (y - y0) / (y1 - y0)
            k = k * k * (3 - 2 * k)
            return v0 + (v1 - v0) * k
    return table[-1][1]


def _spline(keys, count):
    """`count` points along a smooth curve through `keys` (tuples of numbers)."""
    last = len(keys) - 1
    out = []
    for i in range(count):
        s = last * i / (count - 1)
        k = min(int(s), last - 1)
        t = s - k
        p0, p1, p2, p3 = keys[max(k - 1, 0)], keys[k], keys[k + 1], keys[min(k + 2, last)]
        out.append(
            tuple(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
                for a, b, c, d in zip(p0, p1, p2, p3)
            )
        )
    return out


# The body: a soft, sagging tube of cloth from under the head to the tail, with a short cape over it.
BODY_ENDS = (-0.42, 0.74)
BODY_TOP = [(-0.42, 0.60), (-0.25, 0.72), (0.0, 0.77), (0.25, 0.72), (0.5, 0.63), (0.74, 0.50)]
BODY_WIDTH = [(-0.42, 0.27), (-0.2, 0.34), (0.1, 0.385), (0.4, 0.37), (0.74, 0.26)]
BODY_BOTTOM = 0.33
BODY_MIDDLE = (BODY_ENDS[0] + BODY_ENDS[1]) / 2
BODY_REACH = (BODY_ENDS[1] - BODY_ENDS[0]) / 2
# the cape layers: from y, to y, how far out from the body, how far the hem hangs below the ridge, wave height, wave phase
CAPE = ((-0.16, 0.56, 0.07, 0.27, 0.045, 0.0), (-0.24, 0.66, 0.035, 0.41, 0.05, 0.5))
CAPE_WAVE = 0.28  # metres from one scallop to the next
CAPE_CORNER = 0.2 # metres over which the hem rises to meet the ridge at each end
CAPE_ROWS = (0.0, 0.10, 0.50, 1.0)  # from the hem to the ridge, the first band is the trim


def _section(y):
    """(half width, height of the middle, half height) of the body's oval at y."""
    u = _clamp((y - BODY_MIDDLE) / BODY_REACH, -1, 1)
    k = math.sqrt(max(0.0, 1 - u**4))
    top = _interp(BODY_TOP, y)
    return _interp(BODY_WIDTH, y) * k, (top + BODY_BOTTOM) / 2, (top - BODY_BOTTOM) / 2 * k


def _cloth_weights(lion, y, z):
    front = _clamp((0.10 - y) / 0.40)
    front = front * front * (3 - 2 * front)
    high = _clamp((z - 0.38) / 0.42)
    back = _clamp((0.50 - y) / 0.45)
    w = {
        f"{lion}_front_chest": front * high,
        f"{lion}_front_hips": front * (1 - high),
        f"{lion}_back_chest": (1 - front) * back,
        f"{lion}_back_hips": (1 - front) * (1 - back),
    }
    return {k: v for k, v in w.items() if v > 1e-4}


def _body(m, lion, look):
    cloth = look["cloth"]
    rows = []
    for i in range(13):
        psi = -math.pi / 2 + math.pi * i / 12
        y = BODY_MIDDLE + BODY_REACH * math.sin(psi)
        a, zc, b = _section(y)
        if i in (0, 12):
            rows.append([Vector((0, y, zc))])
        else:
            rows.append([Vector((a * math.sin(t), y, zc + b * math.cos(t))) for t in (2 * math.pi * k / 14 for k in range(14))])
    weights = [[_cloth_weights(lion, p.y, p.z) for p in row] for row in rows]
    m.patch(rows, weights, lambda i, k: cloth, lambda p: Vector((p.x, (p.y - BODY_MIDDLE) * 1.5, p.z - _section(p.y)[1])))

    for y0, y1, off, drop, wave, phase in CAPE:
        columns = round((y1 - y0) / 0.04)
        grid = []
        for i in range(columns + 1):
            y = y0 + (y1 - y0) * i / columns
            a, zc, b = _section(y)
            b += off
            ridge = zc + b
            e = min(1.0, min(i, columns - i) * (y1 - y0) / columns / CAPE_CORNER)
            hang = 0.12 + 0.88 * math.sqrt(1 - (1 - e) ** 2)
            ripple = 0.5 - 0.5 * math.cos(2 * math.pi * ((y - y0) / CAPE_WAVE + phase))
            hem = ridge - (drop + wave * ripple) * hang
            low = math.asin(_clamp((hem - zc) / b, -1, 1))
            grid.append((y, a + off, zc, b, low, hang))

        def at(side, f):
            return [
                Vector((side * (a + 0.01 * (1 - f) ** 2 * hang) * math.cos(low + (math.pi / 2 - low) * f), y, zc + b * math.sin(low + (math.pi / 2 - low) * f)))
                for y, a, zc, b, low, hang in grid
            ]

        def rolled(side):  # the hem turns under and in, so the edge has some thickness
            return [p + Vector((-side * 0.012, 0, -0.016)) for p in at(side, 0.0)]

        rows = [rolled(-1)] + [at(-1, f) for f in CAPE_ROWS] + [at(1, f) for f in reversed(CAPE_ROWS[:-1])] + [rolled(1)]
        weights = [[_cloth_weights(lion, p.y, p.z) for p in row] for row in rows]
        last = len(rows) - 2
        m.patch(
            rows,
            weights,
            lambda i, k: look["edge"] if i in (0, 1, last - 1, last) else cloth,
            lambda p: Vector((p.x, 0, p.z - 0.5)),
            wrap=False,
        )

    # tail: one smooth cream tuft, three merged lobes curling up
    keys = [(0.70, 0.47, 0.085), (0.79, 0.52, 0.125), (0.87, 0.59, 0.115), (0.92, 0.69, 0.125), (0.91, 0.79, 0.105), (0.85, 0.86, 0.045)]
    points = _spline(keys, 12)
    m.path([Vector((0, y, z)) for y, z, _ in points], [Vector((1, 0, 0))] * 12, [r for _, _, r in points], {f"{lion}_tail": 1}, CREAM, 10)


def _leg(m, lion, look, kind, side, sign):
    y = YF if kind == "front" else YB
    prefix = f"{lion}_{kind}_"
    x = sign * LEG_X
    hips, upper, lower, foot = (prefix + n for n in ("hips", f"upper_leg_{side}", f"lower_leg_{side}", f"foot_{side}"))
    cloth, band = look["cloth"], look["band"]
    rings = [  # height, radius, bone weights, colour of the band below
        (0.400, 0.100, {hips: 1}, cloth),
        (0.320, 0.114, {hips: 1, upper: 1}, cloth),
        (0.230, 0.120, {upper: 1}, band),  # a thin band at the knee
        (0.205, 0.121, {upper: 1, lower: 1}, cloth),
        (0.150, 0.114, {lower: 1}, cloth),
        (0.118, 0.108, {lower: 1}, CREAM),  # the fur cuff above the paw
        (0.092, 0.132, {lower: 1, foot: 1}, CREAM),
        (0.058, 0.110, {foot: 1}, CREAM),
    ]
    m.tube([((x, y, z), r, r, w, s) for z, r, w, s in rings], 10)
    m.ellipsoid((x, y - 0.035, 0.060), (0.115, 0.15, 0.058), {foot: 1}, CREAM, 10, 4)


# The head, in its own frame: the middle of the dome is the origin and the face looks along -y.
DOME = (0.37, 0.32, 0.32)
BROW = [
    (0.085, 0.14, 0.034), (0.125, 0.185, 0.046), (0.175, 0.205, 0.054), (0.23, 0.200, 0.056), (0.275, 0.16, 0.055),
    (0.31, 0.09, 0.052), (0.328, 0.01, 0.05), (0.33, -0.06, 0.044), (0.318, -0.125, 0.03),
]
EYE_RADII = (0.105, 0.07, 0.11)
EYE_ANGLES = (0, 20, 44, 54, 66, 80, 100)  # degrees from straight ahead: pupil, iris, dark ring, white, white, white
SMILE_UPPER = 0.085  # how far the corners of the mouth rise above its middle


def _surface(x, z, lift=0.0):
    """The point on the front of the dome at (x, z), moved `lift` out along its normal, and that normal."""
    rx, ry, rz = DOME
    y = -ry * math.sqrt(max(0.0, 1 - (x / rx) ** 2 - (z / rz) ** 2))
    n = Vector((x / rx**2, y / ry**2, z / rz**2)).normalized()
    return Vector((x, y, z)) + n * lift, n


def _facing(n):
    return Vector((0, -1, 0)).rotation_difference(n)


def _eye(m, lion, look, sign):
    head, lids = {f"{lion}_head": 1}, {f"{lion}_eyelids": 1}
    rx, ry, rz = EYE_RADII
    centre = Vector((EYE.x * sign, EYE.y, EYE.z))
    sides = 16

    def on_eye(alpha, beta, lift=0.0):
        p = Vector((rx * math.sin(alpha) * math.cos(beta), -ry * math.cos(alpha), rz * math.sin(alpha) * math.sin(beta)))
        return centre + p + Vector((0, -lift, 0))

    rows = [[on_eye(math.radians(a), 2 * math.pi * k / sides) for k in range(1 if a == 0 else sides)] for a in EYE_ANGLES]
    rows[0] = [on_eye(0, 0)]
    colours = ("hair_black", "wood_brown", "hair_black", CREAM, CREAM, CREAM)

    def colour(i, k):
        if i >= 4 and k in (2, 3, 4, 5):  # a thin dark lid line along the top
            return "hair_black"
        return colours[i]

    m.patch(rows, [[head] * len(r) for r in rows], colour, lambda p: p - centre)
    # one round highlight, top right
    spot = [on_eye(math.radians(24), math.radians(52), 0.004)]
    ring = [on_eye(math.radians(24), math.radians(52), 0.004) + Vector((math.cos(a) * 0.016, 0, math.sin(a) * 0.016)) for a in (2 * math.pi * k / 10 for k in range(10))]
    m.patch([spot, ring], [[head], [head] * 10], lambda i, k: WHITE, lambda p: Vector((0, -1, 0)))
    # the eyelid: a cap over the eye, hinged on the eye's axis (see skeleton)
    tilt = Quaternion((1, 0, 0), math.radians(-50))
    cap = []
    for polar in (0, 22, 44, 66):
        count = 1 if polar == 0 else 12
        cap.append([centre + tilt @ Vector((math.sin(math.radians(polar)) * math.cos(a) * 0.12, math.sin(math.radians(polar)) * math.sin(a) * 0.12, math.cos(math.radians(polar)) * 0.085)) for a in (2 * math.pi * k / 12 for k in range(count))])
    m.patch(cap, [[lids] * len(r) for r in cap], lambda i, k: look["cloth"], lambda p: p - centre)


def _head(m, lion, look):
    head, jaw = {f"{lion}_head": 1}, {f"{lion}_jaw": 1}
    cloth = look["cloth"]
    with m.placed(Matrix.Translation(HEAD_C)):
        m.ellipsoid((0, 0, 0), DOME, head, cloth, 28, 16)

        for sign in (1, -1):
            # a thick cream roll over each eye, curling down the outer side of the face
            centres, ups, radii = [], [], []
            for x, z, r in _spline(BROW, 12):
                p, n = _surface(x * sign, z, r * 0.5)
                centres.append(p)
                ups.append(n)
                radii.append(r)
            m.path(centres, ups, radii, head, CREAM, 8)
            _eye(m, lion, look, sign)
            # a big round ear: cream outside, an inner triangle in front
            ear = Vector((0.265 * sign, -0.015, 0.245))
            turn = Quaternion((0, 1, 0), math.radians(22 * sign))
            m.ellipsoid(ear, (0.105, 0.05, 0.13), head, CREAM, 12, 7, turn)
            m.ellipsoid(ear + turn @ Vector((0, -0.03, -0.005)), (0.07, 0.035, 0.095), head, look["ears"], 10, 6, turn)
            # two small balls between the eyes
            p, n = _surface(0.03 * sign, 0.065, 0.008)
            m.ellipsoid(p, (0.022, 0.022, 0.022), head, look["balls"], 8, 5)
            # nose lobes with a dark dent each
            m.ellipsoid((0.062 * sign, -0.315, -0.078), (0.042, 0.036, 0.038), head, cloth, 8, 5)
            m.ellipsoid((0.066 * sign, -0.348, -0.085), (0.02, 0.012, 0.015), head, "deep_red", 6, 4)
        # nose: one big round ball
        m.ellipsoid((0, -0.318, -0.05), (0.065, 0.055, 0.058), head, cloth, 10, 6)

        # forehead gem in a thick ring
        p, n = _surface(0, 0.2)
        m.ellipsoid(p + n * 0.005, (0.088, 0.03, 0.088), head, look["ring"], 14, 5, _facing(n))
        m.ellipsoid(p + n * 0.02, (0.058, 0.034, 0.058), head, "jade", 14, 5, _facing(n))

        # horn: a short cone with thin rings
        base, tip = Vector((0, -0.04, 0.29)), Vector((0, -0.13, 0.50))
        stops = [(0.0, "horn"), (0.27, "rings"), (0.31, "horn"), (0.49, "rings"), (0.53, "horn"), (0.71, "rings"), (0.75, "horn")]
        rings = []
        for s, colour in stops:
            r = 0.062 * (1 - s) + 0.012 * s + (0.005 if colour != "horn" or s in (0.31, 0.53, 0.75) else 0.0)
            rings.append((base + (tip - base) * s, r, r, head, look[colour]))
        rings.append((tip, 0.012, 0.012, head, look["horn"]))
        m.tube(rings, 10)

        # the mouth: a thick cream roll above and below, red inside, a pink tongue
        xs = [-0.27 + 0.54 * i / 12 for i in range(13)]
        upper, up_n, up_r, lower, low_r = [], [], [], [], []
        for x in xs:
            z = -0.15 + SMILE_UPPER * (x / 0.27) ** 2
            r = 0.036 - 0.011 * (x / 0.27) ** 2
            p, n = _surface(x, z, 0.012)
            upper.append(p)
            up_n.append(n)
            up_r.append(r)
        m.path(upper, up_n, up_r, head, CREAM, 8)
        low = [Vector((x * 0.25 / 0.27, -0.26 + 0.045 * (x / 0.27) ** 2, -0.27 + 0.2 * (x / 0.27) ** 2)) for x in xs]
        m.path(low, [Vector((0, 0, 1))] * 13, [0.032 - 0.008 * (x / 0.27) ** 2 for x in xs], jaw, CREAM, 8)
        inside = [
            [p + Vector((0, 0.03, 0)) for p in upper],
            [(p + q) / 2 + Vector((0, 0.08, 0)) for p, q in zip(upper, low)],
            [q + Vector((0, 0.03, 0)) for q in low],
        ]
        mix = {f"{lion}_head": 0.5, f"{lion}_jaw": 0.5}
        m.patch(inside, [[head] * 13, [mix] * 13, [jaw] * 13], lambda i, k: "deep_red", lambda p: Vector((0, -1, 0)), wrap=False)
        m.ellipsoid((0, -0.255, -0.225), (0.10, 0.07, 0.03), jaw, "pink", 8, 4)

        # beard: one smooth cream mass with a softly scalloped lower edge
        m.ellipsoid((0, -0.225, -0.34), (0.24, 0.13, 0.09), jaw, CREAM, 12, 6)
        for x in (-0.18, -0.09, 0.0, 0.09, 0.18):
            m.ellipsoid((x, -0.24, -0.395), (0.068, 0.075, 0.066), jaw, CREAM, 8, 4)


def build_lion_mesh(lion, material):
    look = LOOKS[lion]
    m = LionMesh(origin=(LIONS[lion], 0, 0))
    count = {}

    def tris():
        return sum(len(f) - 2 for f in m.faces)

    before = tris()
    _body(m, lion, look)
    count["body"], before = tris() - before, tris()
    for kind in ("front", "back"):
        for side, sign in (("L", 1), ("R", -1)):
            _leg(m, lion, look, kind, side, sign)
    count["legs"], before = tris() - before, tris()
    _head(m, lion, look)
    count["head"] = tris() - before
    TRIANGLES[lion] = count
    return m.build(f"lion_{lion}", [material])


# --- Animation ---


@dataclass
class State:
    front: Pose
    back: Pose
    costume: dict  # head, jaw, eyelids, tail -> (pitch, roll, yaw)
    up: dict  # "front" / "back" -> metres above the ground


def state_from(P):
    """Poses from a table of numbers (degrees; the keys are named in `idle_params`)."""
    poses = {}
    for k, kind in (("f", "front"), ("b", "back")):
        p = Pose()
        hp, hr, hy = P[k + "_hips_pitch"], P[k + "_hips_roll"], P[k + "_hips_yaw"]
        p.turn("hips", hp, hr, hy)
        for side in "LR":
            sw, kn = P[f"{k}_swing{side}"], P[f"{k}_knee{side}"]
            p.turn(f"upper_leg_{side}", -sw - hp, -hr, -hy)  # the hips' turn is undone in the legs
            p.turn(f"lower_leg_{side}", kn)
            p.turn(f"foot_{side}", sw - kn)
        p.turn("spine", P[k + "_spine_pitch"], P[k + "_spine_roll"], P[k + "_spine_yaw"])
        p.turn("chest", P[k + "_chest_pitch"], P[k + "_chest_roll"], P[k + "_chest_yaw"])
        for side in "LR":
            p.turn(f"upper_arm_{side}", P[k + "_arm_pitch"], 0, P[k + "_arm_yaw"])
        poses[kind] = p
    costume = {
        "head": (P["head_pitch"], P["head_roll"], P["head_yaw"]),
        "jaw": (P["jaw"], 0, 0),
        "eyelids": (P["lids"], 0, 0),
        "tail": (P["tail_pitch"], 0, P["tail_yaw"]),
    }
    return State(poses["front"], poses["back"], costume, {"front": P["f_up"], "back": P["b_up"]})


class Rig:
    """The armature and the two lion meshes: poses them, keeps each performer's feet on the ground, keys clips."""

    def __init__(self, armature, bodies):
        self.armature, self.bodies = armature, bodies
        self.parts = []  # (pose bone, rest quaternion, lion, kind or None, base name)
        for bone in armature.pose.bones:
            name = bone.name
            rest = bone.bone.matrix_local.to_quaternion()
            if name == "root":
                self.parts.append((bone, rest, None, None, "root"))
            elif name[2:].startswith(("front_", "back_")):
                kind = "front" if name[2:].startswith("front_") else "back"
                self.parts.append((bone, rest, name[0], kind, name[2 + len(kind) + 1 :]))
            else:
                self.parts.append((bone, rest, name[0], None, name[2:]))
        # the vertices of each performer's feet
        self.feet = {}
        for lion, body in bodies.items():
            groups = {g.index: g.name for g in body.vertex_groups}
            for kind in ("front", "back"):
                wanted = {f"{lion}_{kind}_foot_L", f"{lion}_{kind}_foot_R"}
                ids = [v.index for v in body.data.vertices if sum(g.weight for g in v.groups if groups[g.group] in wanted) > 0.5]
                self.feet[(lion, kind)] = np.array(ids)

    def _apply(self, states, ups):
        for bone, rest, lion, kind, base in self.parts:
            if lion is None:
                q = Quaternion()
            elif kind:
                q = turn_quaternion(getattr(states[lion], kind).turns.get(base, (0, 0, 0)))
            else:
                q = turn_quaternion(states[lion].costume.get(base, (0, 0, 0)))
            bone.rotation_quaternion = rest.inverted() @ q @ rest
            if kind and base == "hips":
                bone.location = rest.inverted() @ Vector((0, 0, ups[(lion, kind)]))

    def _lowest(self):
        low = {}
        for lion, body in self.bodies.items():
            evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
            mesh = evaluated.to_mesh()
            co = np.empty(len(mesh.vertices) * 3)
            mesh.vertices.foreach_get("co", co)
            evaluated.to_mesh_clear()
            z = co[2::3]
            for kind in ("front", "back"):
                low[(lion, kind)] = float(z[self.feet[(lion, kind)]].min())
        return low

    def stand(self, states):
        """Pose both lions with each performer's lowest foot on the ground; `State.up` lifts them from there."""
        self._apply(states, defaultdict(float))
        bpy.context.view_layer.update()
        low = self._lowest()
        ups = {key: states[key[0]].up[key[1]] - z for key, z in low.items()}
        self._apply(states, ups)
        bpy.context.view_layer.update()

    def add_clip(self, name, frames, params_at, only=None):
        """Key every frame of a clip. `params_at(t, i)` is the table of numbers of lion i at t = 0..1.

        `only` (a set of bone names) keys just those bones, so the clip can play on top of another.
        """
        armature = self.armature
        armature.animation_data_create()
        armature.animation_data.action = bpy.data.actions.new(name)
        last = {}
        for frame in range(frames + 1):
            t = frame / frames
            self.stand({lion: state_from(params_at(t, i)) for i, lion in enumerate(LIONS)})
            for bone, rest, lion, kind, base in self.parts:
                if only is not None and bone.name not in only:
                    continue
                q = bone.rotation_quaternion
                if bone.name in last and last[bone.name].dot(q) < 0:
                    bone.rotation_quaternion = -q
                last[bone.name] = bone.rotation_quaternion.copy()
                bone.keyframe_insert("rotation_quaternion", frame=frame)
                if kind and base == "hips":
                    bone.keyframe_insert("location", frame=frame)
        action = armature.animation_data.action
        armature.animation_data.action = None
        track = armature.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, action)
        strip.name = name
        track.mute = True

    def show(self, clip, frame):
        for track in self.armature.animation_data.nla_tracks:
            track.mute = track.name != clip
        bpy.context.scene.frame_set(frame)
        bpy.context.view_layer.update()


# --- The motions. Every function returns a table of numbers in degrees (metres for the `up` keys). ---

BEAT = 0.6  # seconds


def _smooth(t, a, b):
    x = _clamp((t - a) / (b - a))
    return x * x * (3 - 2 * x)


def idle_params(t, i):
    """Both performers bob on the beat (knees bend, head dips and lifts, front rears up a little at the top)."""
    P = defaultdict(float)
    tau = 2 * math.pi * t

    def dip(lag):
        return 0.5 - 0.5 * math.cos(4 * tau - 2 * math.pi * lag)

    front, back, head = dip(0.0), dip(0.05), dip(0.04 + 0.05 * i)
    for side in "LR":
        P[f"f_swing{side}"], P[f"f_knee{side}"] = 12 + 16 * front, 24 + 34 * front
        P[f"b_swing{side}"], P[f"b_knee{side}"] = 14 + 14 * back, 28 + 30 * back
    sway = math.sin(tau)
    P["f_hips_roll"], P["b_hips_roll"] = 2 * sway, -2 * sway
    P["f_chest_pitch"], P["f_chest_yaw"] = -3 + 5 * front, 2 * math.sin(tau + 0.6 * i)
    P["b_spine_pitch"], P["b_chest_pitch"] = 3 * back, 2 * back
    P["head_pitch"] = -9 + 15 * head
    P["head_roll"] = (2 + i) * math.cos(tau)
    P["head_yaw"] = (3 + 1.5 * i) * math.sin(tau + 0.7 * i)
    P["f_arm_pitch"], P["f_arm_yaw"] = 0.5 * P["head_pitch"], 0.6 * P["head_yaw"]
    P["jaw"] = 6 + 4 * head
    P["tail_yaw"] = 22 * math.sin(2 * tau + 0.5 * i)
    P["tail_pitch"] = 6 * math.sin(4 * tau)
    return P


def walk_params(t, i):
    """The four legs walk in step, the back performer a touch behind."""
    P = defaultdict(float)
    theta = 2 * math.pi * t
    for k, lag in (("f", 0.0), ("b", 0.35)):
        for side, shift in (("L", 0.0), ("R", math.pi)):
            a = theta - lag + shift
            P[f"{k}_swing{side}"] = 14 + 22 * math.sin(a)
            P[f"{k}_knee{side}"] = 26 + 34 * max(0.0, math.cos(a))
    P["f_hips_yaw"], P["b_hips_yaw"] = 4 * math.sin(theta), -4 * math.sin(theta - 0.35)
    P["f_chest_yaw"], P["b_chest_yaw"] = -3 * math.sin(theta), 3 * math.sin(theta - 0.35)
    P["f_hips_roll"], P["b_hips_roll"] = 3 * math.cos(theta), 3 * math.cos(theta - 0.35)
    P["head_pitch"] = -8 + 3 * math.sin(2 * theta + 0.4 * i)
    P["head_yaw"] = (5 + i) * math.sin(theta + 0.5 * i)
    P["f_arm_pitch"], P["f_arm_yaw"] = 0.5 * P["head_pitch"], 0.6 * P["head_yaw"]
    P["jaw"] = 6
    P["tail_yaw"] = 25 * math.sin(theta + 0.8)
    P["tail_pitch"] = 5 * math.cos(2 * theta)
    return P


def _air(t, takeoff, landing):
    """(height 0..1, tuck 0..1) while off the ground."""
    x = (t - takeoff) / (landing - takeoff)
    if not 0 < x < 1:
        return 0.0, 0.0
    return 4 * x * (1 - x), math.sin(math.pi * x) ** 0.6


def _crouch(t, takeoff, landing):
    """Down before the push-off, and down again to take the landing."""
    before = _smooth(t, 0.0, takeoff - 0.05) * (1 - _smooth(t, takeoff - 0.05, takeoff + 0.02))
    after = 0.9 * _smooth(t, landing - 0.02, landing + 0.07) * (1 - _smooth(t, landing + 0.07, 1.0))
    return before + after


def step_params(s, t, i):
    """A real jump to the side (s = +1 left, -1 right): crouch, the front leaves the ground first, the back a moment
    later, the front rises higher with a high knee, both land with bent knees in the idle start pose."""
    P = idle_params(0.0, i)
    late = 0.02 * i
    for k, takeoff, landing, height, lift, tuck_knee in (("f", 0.24, 0.66, 0.17, 62, 66), ("b", 0.32, 0.72, 0.10, 26, 46)):
        h, tuck = _air(t, takeoff + late, landing + late)
        c = _crouch(t, takeoff + late, landing + late)
        P[k + "_up"] += height * h
        lead, trail = ("L", "R") if s > 0 else ("R", "L")
        for side in "LR":
            P[f"{k}_swing{side}"] += 30 * c if k == "f" else 28 * c
            P[f"{k}_knee{side}"] += 62 * c if k == "f" else 60 * c
        P[f"{k}_swing{lead}"] += lift * tuck
        P[f"{k}_knee{lead}"] += tuck_knee * tuck
        P[f"{k}_swing{trail}"] += (-24 if k == "f" else 12) * tuck
        P[f"{k}_knee{trail}"] += (38 if k == "f" else 40) * tuck
        if k == "f":
            P["f_chest_pitch"] += 10 * c - 14 * tuck
            P["f_hips_pitch"] += -5 * tuck
            P["head_pitch"] += 14 * c - 26 * tuck
            P["jaw"] += 14 * tuck
        else:
            P["b_spine_pitch"] += 4 * c - 8 * tuck
    lean = _smooth(t, 0.08 + 0.03 * i, 0.3) * (1 - _smooth(t, 0.62, 0.96))
    P["f_hips_roll"] += s * 7 * lean
    P["b_hips_roll"] += s * 5 * lean
    P["f_chest_roll"] += s * 5 * lean
    P["head_roll"] += s * 12 * lean
    P["head_yaw"] += s * 10 * lean
    P["f_arm_pitch"] = 0.5 * P["head_pitch"]
    P["f_arm_yaw"] += s * 8 * lean
    P["tail_yaw"] += -s * 18 * lean
    return P


def head_shake_params(t, i):
    """The front performer swings the head side to side, the back performer stays put."""
    P = idle_params(0.0, i)
    swing = 17 * math.sin(4 * math.pi * t) + 3 * i * math.sin(8 * math.pi * t)
    P["head_yaw"] += swing
    P["head_roll"] += (4 + 2 * i) * math.sin(8 * math.pi * t)
    P["f_arm_yaw"] += 0.6 * swing
    P["f_chest_yaw"] += 0.2 * swing
    P["jaw"] += 4 * math.sin(2 * math.pi * t) ** 2
    return P


def mouth_params(t, i):
    P = idle_params(0.0, i)
    P["jaw"] += 30 * math.sin(math.pi * t) ** 2
    return P


def blink_params(t, i):
    P = idle_params(0.0, i)
    P["lids"] = 140 * math.sin(math.pi * t) ** 2
    return P
