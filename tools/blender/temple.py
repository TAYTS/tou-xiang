"""The temple at the end of the route, inspired by Cheng Hoon Teng in Malacca: the gate, the walls, the forecourt ground,
the hall front and four lanterns (build_temple_gate.py), and the censer (build_censer.py).

Game axes, metres: z = 0 is where the street ends, +Z runs into the temple, x = 0 is the middle of the street, y = 0 is the
ground (the top of the paving). Everything faces -Z, toward the runner coming from the street.
The gate stands at z = 4, the censer at z = 9, the hall's front steps start at z = 12.6 and its front wall is at z = 14.
No text and no faces anywhere: the name board over the gate is blank, the ridge ornaments are abstract.
"""

import math
import sys
from bisect import bisect_right
from contextlib import contextmanager
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector  # noqa: E402
from street_kit import Kit  # noqa: E402

GATE_Z = 4.0
CENSER_Z = 9.0
SAND_Y = 0.92
WALL_X = 7.0  # the forecourt walls
GROUND_X = 9.0
GROUND_END = 14.4  # the ground stops under the hall
STEPS_Z = 12.6  # where the hall's front steps start
PLATFORM_Z = 13.2  # the front of the raised platform
PLATFORM_Y = 0.6
HALL_WALL_Z = 14.0
HALL_HALF = 4.5  # half the width of the hall's pillar row
PLATFORM_HALF = 5.2
STONE = 0.62  # shade that turns wall_cream into a warm stone grey
# The street road is a grey-brown of about sRGB (122, 108, 100); the shade multiplies in linear light, so this is the wall_cream -> road factor.
ROAD = (0.22, 0.19, 0.195)


class TempleKit(Kit):
    """Kit with `tone`: a brightness factor on the baked shading of the faces built inside it (for stone greys from wall_cream)."""

    def __init__(self):
        super().__init__()
        self._marks = [(0, 1.0)]

    @contextmanager
    def tone(self, value):
        previous = self._marks[-1][1]
        self._marks.append((len(self.faces), value))
        try:
            yield
        finally:
            self._marks.append((len(self.faces), previous))

    def finish(self, name, material):
        obj = super().finish(name, material)
        mesh = obj.data
        assert len(mesh.polygons) == len(self.faces), "validate() dropped faces: the tones would slip"
        layer = mesh.color_attributes["shade"]
        starts = [m[0] for m in self._marks]
        done = set()
        for polygon in mesh.polygons:
            factor = self._marks[bisect_right(starts, polygon.index) - 1][1]
            if factor == 1.0:
                continue
            fr, fg, fb = factor if isinstance(factor, tuple) else (factor,) * 3
            for loop in polygon.loop_indices:
                v = mesh.loops[loop].vertex_index
                if v not in done:
                    done.add(v)
                    r, g, b, a = layer.data[v].color
                    layer.data[v].color = (r * fr, g * fg, b * fb, a)
        return obj

    def disc(self, centre, radius, z_face, swatch, sides=14):
        """A flat disc in the xy plane (a window or medallion) facing `z_face` (-1 or +1)."""
        cx, cy, cz = centre
        points = [(cx + radius * math.cos(2 * math.pi * k / sides), cy + radius * math.sin(2 * math.pi * k / sides), cz) for k in range(sides)]
        self.face(points, (0, 0, z_face), swatch)

    def ring(self, centre, r0, r1, z_face, swatch, sides=16):
        cx, cy, cz = centre
        for k in range(sides):
            a, b = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides
            self.face(
                [
                    (cx + r0 * math.cos(a), cy + r0 * math.sin(a), cz),
                    (cx + r1 * math.cos(a), cy + r1 * math.sin(a), cz),
                    (cx + r1 * math.cos(b), cy + r1 * math.sin(b), cz),
                    (cx + r0 * math.cos(b), cy + r0 * math.sin(b), cz),
                ],
                (0, 0, z_face),
                swatch,
            )

    def stud(self, centre, right, up, normal, half, height, swatch):
        """A four-sided pyramid stud on a flat face: 4 triangles."""
        c = _v(centre)
        corners = [
            c + _v(right) * sx * half + _v(up) * sy * half
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
        tip = c + _v(normal) * height
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            self.face([tuple(a), tuple(b), tuple(tip)], tuple((a + b) / 2 - c + _v(normal) * 0.3), swatch)


def _v(p):
    return Vector(p)


# --- Curved tiled roof ---


class Roof:
    """A curved roof: ridge along x at z = cz, eaves at z = cz -/+ hz, eaves curling up and the corners lifting strongly."""

    def __init__(self, cz, hx, hz, eave, ridge, thick=0.18, corner=0.5, curl=0.3, front_only=False):
        self.cz, self.hx, self.hz = cz, hx, hz
        self.eave, self.ridge, self.thick = eave, ridge, thick
        self.corner, self.curl, self.front_only = corner, curl, front_only

    def y(self, x, z):
        d = min(1.0, abs(z - self.cz) / self.hz)
        base = self.ridge - (self.ridge - self.eave) * (1 - (1 - d) ** 2)  # steep at the ridge, flat at the eave
        tip = self.curl * max(0.0, (d - 0.72) / 0.28) ** 2  # the eave edge curls up
        lift = self.corner * (abs(x) / self.hx) ** 3 * d**2  # and the corners at the ends of the roof lift more
        return base + tip + lift

    def under(self, x, z):
        return self.y(x, z) - self.thick

    def build(self, kit, tiles=("roof_slate", "cloth_dark"), under="wood_brown", edge="deep_red"):
        n = max(2, round(2 * self.hx / 0.6))
        xs = [-self.hx + 2 * self.hx * i / n for i in range(n + 1)]
        ds = [0.0, 0.25, 0.5, 0.72, 0.88, 1.0]
        for side in (-1,) if self.front_only else (-1, 1):
            zs = [self.cz + side * d * self.hz for d in ds]
            for j in range(len(ds) - 1):
                za, zb = zs[j], zs[j + 1]
                for i in range(n):
                    xa, xb = xs[i], xs[i + 1]
                    colour = tiles[i % 2]
                    top = [(xa, self.y(xa, za), za), (xb, self.y(xb, za), za), (xb, self.y(xb, zb), zb), (xa, self.y(xa, zb), zb)]
                    kit.face(top, (0, 1, 0), colour)
                    low = [(x, self.under(x, z), z) for x, _, z in top]
                    kit.face(low, (0, -1, 0), under)
                for x, outward in ((-self.hx, (-1, 0, 0)), (self.hx, (1, 0, 0))):
                    kit.face(
                        [(x, self.y(x, za), za), (x, self.y(x, zb), zb), (x, self.under(x, zb), zb), (x, self.under(x, za), za)],
                        outward,
                        edge,
                    )
            ze = zs[-1]
            for i in range(n):
                xa, xb = xs[i], xs[i + 1]
                kit.face(
                    [(xa, self.y(xa, ze), ze), (xb, self.y(xb, ze), ze), (xb, self.under(xb, ze), ze), (xa, self.under(xa, ze), ze)],
                    (0, 0, side),
                    edge,
                )


def ridge_bar(kit, roof, ornate):
    """The ridge cap along x with swallowtail ends (燕尾脊): jade with gold edges, a red band and gold studs; abstract only."""
    top = roof.ridge + 0.2
    half = roof.hx - 0.15
    start = half - 1.6
    right = []
    for k in range(0, 5):
        t = k / 4
        right.append((start + 1.4 * t, top + 0.5 * t**2))
    p_outer = (half + 0.1, top + 0.72)  # the upper prong
    p_notch = (half - 0.14, top + 0.42)
    p_lower = (half + 0.16, top + 0.2)  # the lower prong
    p_base = (half - 0.05, roof.ridge - 0.17)
    profile = right + [p_outer, p_notch, p_lower, p_base]
    # left base, the left tail up to the middle, then the right side down to its base; the middle is flat
    outline = [(-profile[-1][0], profile[-1][1])] + [(-u, v) for u, v in reversed(profile[:-1])] + profile
    z0, z1 = roof.cz - 0.13, roof.cz + 0.13
    kit.extrude(outline, "z", z0, z1, "jade", ends=("-", "+"), side="gold")
    band_half = start + 0.5
    for z, out in ((z0 - 0.012, -1), (z1 + 0.012, 1)):
        kit.face([(-band_half, top - 0.2, z), (band_half, top - 0.2, z), (band_half, top - 0.08, z), (-band_half, top - 0.08, z)], (0, 0, out), "lantern_red")
        k = int(band_half / 0.8)
        for i in range(-k, k + 1):
            kit.stud((i * 0.8, top - 0.14, z), (1, 0, 0), (0, 1, 0), (0, 0, out), 0.04, 0.03, "gold")
    for sign in (-1, 1):  # a pearl in each fork
        kit.ball((sign * (half - 0.02), top + 0.42, roof.cz), (0.07, 0.07, 0.07), "amber_light", sides=6, bands=4)
    if ornate:
        finial(kit, 0.0, roof.cz, top)
        for sign in (-1, 1):
            scroll(kit, sign * 1.25, top, roof.cz, sign)
            scroll(kit, sign * 2.6, top, roof.cz, sign)


def finial(kit, x, z, y):
    """A tiered finial on the middle of the ridge: gold lotus base, red and jade bands, a jade pearl and an amber spire."""
    rings = [
        ((x, y - 0.05, z), 0.3, "gold"),
        ((x, y + 0.06, z), 0.3, "lantern_red"),
        ((x, y + 0.2, z), 0.24, "gold"),
        ((x, y + 0.28, z), 0.16, "jade"),
        ((x, y + 0.42, z), 0.13, "jade"),
    ]
    kit.stack(rings, sides=8)
    kit.ball((x, y + 0.64, z), (0.24, 0.24, 0.24), "jade", sides=10, bands=6)
    kit.stack(
        [
            ((x, y + 0.86, z), 0.17, "gold"),
            ((x, y + 0.92, z), 0.17, "amber_light"),
            ((x, y + 1.1, z), 0.11, "gold"),
            ((x, y + 1.18, z), 0.11, "lantern_red"),
            ((x, y + 1.42, z), 0.03, "gold"),
        ],
        sides=8,
    )


def scroll(kit, cx, y, z, side, radius=0.34, width=0.075, turns=1.3):
    """A flat curling ribbon (abstract cloud scroll) standing on the ridge, curling toward `side`."""
    cy = y + radius * 0.9
    a0 = -math.pi / 2
    steps = 9
    outer, inner = [], []
    for k in range(steps + 1):
        t = k / steps
        a = a0 + side * 2 * math.pi * turns * t * -1
        r = radius * (1 - 0.72 * t)
        outer.append((cx + side * (r + width / 2) * math.cos(a), cy + (r + width / 2) * math.sin(a)))
        inner.append((cx + side * (r - width / 2) * math.cos(a), cy + (r - width / 2) * math.sin(a)))
    outline = outer + list(reversed(inner))
    kit.extrude(outline, "z", z - 0.05, z + 0.05, "gold", ends=("-", "+"), side="amber_light")


# --- Parts ---


def pillar(kit, x, z, y_base, y_top, r=0.2, stone_h=0.3):
    """A red lacquered pillar on a round stone base, with a gold cap."""
    with kit.tone(STONE):
        kit.stack(
            [
                ((x, y_base, z), r + 0.12, "wall_cream"),
                ((x, y_base + 0.08, z), r + 0.12, "wall_cream"),
                ((x, y_base + 0.2, z), r + 0.06, "wall_cream"),
                ((x, y_base + stone_h, z), r + 0.04, "wall_cream"),
            ],
            sides=10,
        )
    y0 = y_base + stone_h
    kit.stack(
        [
            ((x, y0, z), r + 0.015, "deep_red"),
            ((x, y0 + 0.3, z), r + 0.015, "lantern_red"),
            ((x, y_top - 0.14, z), r * 0.95, "lantern_red"),
            ((x, y_top - 0.06, z), r * 0.95, "gold"),
            ((x, y_top, z), r + 0.03, "gold"),
        ],
        sides=10,
    )


def carved_beam(kit, x0, x1, y0, y1, z0, z1, faces=(-1, 1)):
    """A red beam with gold carved bands on the faces looking along z (the faces in `faces`)."""
    kit.box(x0, x1, y0, y1, z0, z1, "deep_red")
    for f in faces:
        z = (z0 - 0.012) if f < 0 else (z1 + 0.012)
        h = y1 - y0
        for lo, hi in ((y0 + h * 0.08, y0 + h * 0.2), (y1 - h * 0.2, y1 - h * 0.08)):
            kit.face([(x0, lo, z), (x1, lo, z), (x1, hi, z), (x0, hi, z)], (0, 0, f), "gold")
        n = int((x1 - x0) / 0.5)
        for i in range(n):
            cx = x0 + (i + 0.5) * (x1 - x0) / n
            kit.stud((cx, (y0 + y1) / 2, z), (1, 0, 0), (0, 1, 0), (0, 0, f), h * 0.2, 0.025, "lantern_red" if i % 2 else "gold")


def brackets(kit, roof, xs, z_line, side, y0, y_max=None):
    """Stepped gold bracket sets (斗拱) under an eave. `side` is -1 for the front (they reach toward -z). Tiers climb until they meet the roof."""
    colours = ("gold", "amber_light")
    for x in xs:
        y = y0
        tier = 0
        while True:
            h = 0.13
            reach = 0.0 if tier == 0 else 0.22 * tier
            while reach > 0 and y + h > roof.under(x, z_line + side * (0.14 + reach)) - 0.01:
                reach -= 0.04
            if reach < 0 or y + h > roof.under(x, z_line + side * 0.14) - 0.005 or tier > 7:
                break
            half = 0.1 + 0.07 * min(tier, 3)
            za, zb = z_line - 0.12 * side, z_line + side * (0.14 + max(reach, 0.0))
            kit.box(x - half, x + half, y, y + h, min(za, zb), max(za, zb), colours[tier % 2], omit=(("y-",) if tier else ()) + (("z+",) if side < 0 else ("z-",)))
            y += h
            tier += 1


def disc_window(kit, x, y, z, face, r=0.5):
    kit.disc((x, y, z), r, face, "gold", sides=12)
    kit.disc((x, y, z + 0.012 * face), r * 0.82, face, "wood_brown", sides=12)
    kit.disc((x, y, z + 0.024 * face), r * 0.66, face, "amber_light", sides=12)
    q = r * 0.66
    zb = z + 0.036 * face
    kit.face([(x - q, y - 0.012, zb), (x + q, y - 0.012, zb), (x + q, y + 0.012, zb), (x - q, y + 0.012, zb)], (0, 0, face), "wood_brown")
    kit.face([(x - 0.012, y - q, zb), (x + 0.012, y - q, zb), (x + 0.012, y + q, zb), (x - 0.012, y + q, zb)], (0, 0, face), "wood_brown")


def lattice_window(kit, xc, y0, y1, w, z, face):
    """A window with a wood_brown frame and flat lattice bars over a warm amber glow. `z` is the wall plane; `face` -1 looks toward -z."""
    kit.face([(xc - w / 2, y0, z), (xc + w / 2, y0, z), (xc + w / 2, y1, z), (xc - w / 2, y1, z)], (0, 0, face), "amber_light")
    d0, d1 = (z - 0.07, z - 0.01) if face < 0 else (z + 0.01, z + 0.07)
    omit = ("z+",) if face < 0 else ("z-",)
    t = 0.07
    kit.box(xc - w / 2, xc + w / 2, y1 - t, y1, d0, d1, "wood_brown", omit=omit)
    kit.box(xc - w / 2, xc + w / 2, y0, y0 + t, d0, d1, "wood_brown", omit=omit)
    kit.box(xc - w / 2, xc - w / 2 + t, y0 + t, y1 - t, d0, d1, "wood_brown", omit=omit)
    kit.box(xc + w / 2 - t, xc + w / 2, y0 + t, y1 - t, d0, d1, "wood_brown", omit=omit)
    zv, zh = z + face * 0.03, z + face * 0.036
    bars = max(3, round(w / 0.24))
    for i in range(1, bars):
        x = xc - w / 2 + t + (w - 2 * t) * i / bars
        kit.face([(x - 0.014, y0 + t, zv), (x + 0.014, y0 + t, zv), (x + 0.014, y1 - t, zv), (x - 0.014, y1 - t, zv)], (0, 0, face), "wood_brown")
    rows = max(3, round((y1 - y0) / 0.27))
    for j in range(1, rows):
        y = y0 + t + (y1 - y0 - 2 * t) * j / rows
        kit.face([(xc - w / 2 + t, y - 0.014, zh), (xc + w / 2 - t, y - 0.014, zh), (xc + w / 2 - t, y + 0.014, zh), (xc - w / 2 + t, y + 0.014, zh)], (0, 0, face), "wood_brown")


def door_leaf(kit, p0, p1, y0, y1, n, cols=5, rows=9, thick=0.08, studs=True, outer_studs=False):
    """A red door leaf standing on the plan line p0 -> p1 (x, z), its front face looking along `n` (plan), with gold studs."""
    a, b = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    along = (b - a).normalized()
    nn = Vector(n).normalized()
    t = thick / 2

    def P(p, y, off):
        q = p + nn * off
        return (q.x, y, q.y)

    out3 = (nn.x, 0, nn.y)
    back3 = (-nn.x, 0, -nn.y)
    kit.face([P(a, y0, t), P(b, y0, t), P(b, y1, t), P(a, y1, t)], out3, "deep_red")
    kit.face([P(a, y0, -t), P(b, y0, -t), P(b, y1, -t), P(a, y1, -t)], back3, "deep_red")
    kit.face([P(a, y1, t), P(b, y1, t), P(b, y1, -t), P(a, y1, -t)], (0, 1, 0), "deep_red")
    for p, d in ((a, -along), (b, along)):
        kit.face([P(p, y0, t), P(p, y1, t), P(p, y1, -t), P(p, y0, -t)], (d.x, 0, d.y), "deep_red")
    length = (b - a).length
    inset = 0.09
    q0, q1 = a + along * inset, b - along * inset
    py0, py1 = y0 + inset, y1 - inset
    kit.face([P(q0, py0, t + 0.012), P(q1, py0, t + 0.012), P(q1, py1, t + 0.012), P(q0, py1, t + 0.012)], out3, "lantern_red")
    if not studs:
        return
    for i in range(cols):
        for j in range(rows):
            u = (i + 0.5) / cols
            v = (j + 0.5) / rows
            c = q0 + (q1 - q0) * u
            y = py0 + (py1 - py0) * v
            c3 = P(c, y, t + 0.012)
            kit.stud(c3, (along.x, 0, along.y), (0, 1, 0), out3, min(0.05, length / cols * 0.22), 0.035, "gold")


def lantern(kit, x, y_top, z, cord, scale=1.7):
    """A round red lantern on a cord with gold caps and a tassel; `y_top` is where the cord is hooked (the eave)."""
    s = scale
    top = y_top - cord
    kit.stack([((x, y_top, z), 0.012, "gold"), ((x, top, z), 0.012, "gold")], sides=5, caps=(False, False))
    kit.stack([((x, top - 0.05 * s, z), 0.055 * s, "gold"), ((x, top, z), 0.05 * s, "gold")], sides=8)
    mid = top - 0.05 * s - 0.12 * s
    kit.ball((x, mid, z), (0.135 * s, 0.123 * s, 0.135 * s), "lantern_red", sides=10, bands=6)
    for dy in (-0.075 * s, 0.075 * s):  # gold rib rings
        kit.stack([((x, mid + dy - 0.01 * s, z), 0.12 * s, "gold"), ((x, mid + dy + 0.01 * s, z), 0.12 * s, "gold")], sides=10, caps=(False, False))
    bottom = mid - 0.123 * s
    kit.stack([((x, bottom - 0.05 * s, z), 0.05 * s, "gold"), ((x, bottom, z), 0.055 * s, "gold")], sides=8)
    knot = bottom - 0.05 * s
    kit.ball((x, knot - 0.015 * s, z), (0.016 * s,) * 3, "gold", sides=6, bands=4)
    kit.stack([((x, knot - 0.09 * s, z), 0.032 * s, "amber_light"), ((x, knot - 0.025 * s, z), 0.01 * s, "gold")], sides=6)


# --- Walls and ground ---


def wall(kit, axis, a0, a1, fixed, vis, height=2.62, half=0.25):
    """A rendered wall run along `axis` from a0 to a1 at the other coordinate `fixed`; only the face looking along `vis` (+1/-1) is built
    (plus the top). Stone base course, cream body, red band under a slate-tile coping, red pilasters with gold caps."""

    def P(u, y, w):
        return (u, y, fixed + vis * w) if axis == "x" else (fixed + vis * w, y, u)

    out = (0, 0, vis) if axis == "x" else (vis, 0, 0)
    w = half
    base, band = 0.45, height - 0.32
    with kit.tone(STONE):
        kit.face([P(a0, 0, w), P(a1, 0, w), P(a1, base, w), P(a0, base, w)], out, "wall_cream")
    kit.face([P(a0, base, w), P(a1, base, w), P(a1, band, w), P(a0, band, w)], out, "wall_cream")
    kit.face([P(a0, band, w), P(a1, band, w), P(a1, height, w), P(a0, height, w)], out, "deep_red")
    n = max(1, round((a1 - a0) / 3.6))
    for i in range(n + 1):
        u = a0 + (a1 - a0) * i / n
        lo, hi = u - 0.16, u + 0.16
        kit.face([P(lo, base, w + 0.07), P(hi, base, w + 0.07), P(hi, band, w + 0.07), P(lo, band, w + 0.07)], out, "deep_red")
        kit.face([P(lo, base, w), P(lo, base, w + 0.07), P(lo, band, w + 0.07), P(lo, band, w)], _side(axis, -1), "deep_red")
        kit.face([P(hi, base, w), P(hi, base, w + 0.07), P(hi, band, w + 0.07), P(hi, band, w)], _side(axis, 1), "deep_red")
        kit.face([P(lo, band, w + 0.07), P(hi, band, w + 0.07), P(hi, band + 0.07, w + 0.07), P(lo, band + 0.07, w + 0.07)], out, "gold")
    for i in range(n):  # a red frame on each bay between the pilasters
        u0, u1 = a0 + (a1 - a0) * i / n + 0.35, a0 + (a1 - a0) * (i + 1) / n - 0.35
        y0, y1, t = base + 0.3, band - 0.3, 0.07
        if u1 - u0 < 0.8:
            continue
        for (ua, ya, ub, yb) in ((u0, y0, u1, y0 + t), (u0, y1 - t, u1, y1), (u0, y0 + t, u0 + t, y1 - t), (u1 - t, y0 + t, u1, y1 - t)):
            kit.face([P(ua, ya, w + 0.012), P(ub, ya, w + 0.012), P(ub, yb, w + 0.012), P(ua, yb, w + 0.012)], out, "deep_red")
    # slate-tile coping: a small ridge section, in segments that alternate two slate tones
    segments = max(1, round((a1 - a0) / 0.45))
    step = (a1 - a0) / segments
    section = [(-0.36, height), (0.36, height), (0.36, height + 0.1), (0.0, height + 0.3), (-0.36, height + 0.1)]
    for i in range(segments):
        u0, u1 = a0 + i * step, a0 + (i + 1) * step
        outline = [(fixed + vis * ww, y) for ww, y in section]
        ends = ("-",) if i == 0 else (("+",) if i == segments - 1 else ())
        kit.extrude(outline, axis, u0, u1, "roof_slate" if i % 2 == 0 else "cloth_dark", ends=ends)


def _side(axis, sign):
    return (sign, 0, 0) if axis == "x" else (0, 0, sign)


def forecourt(kit):
    """Stone slabs at y = 0 with dark joints between them: a bed at y = -0.03 shows through the gaps."""
    gap = 0.015
    with kit.tone(0.5):
        kit.face([(-GROUND_X, -0.03, 0), (GROUND_X, -0.03, 0), (GROUND_X, -0.03, GROUND_END), (-GROUND_X, -0.03, GROUND_END)], (0, 1, 0), "stone_dark")
    rows = [(0.9 * i, 0.9 * (i + 1)) for i in range(14)] + [(STEPS_Z, PLATFORM_Z), (PLATFORM_Z, GROUND_END)]

    def slab(x0, x1, z0, z1, tone):
        with kit.tone(tone):
            kit.face([(x0 + gap, 0, z0 + gap), (x0 + gap, 0, z1 - gap), (x1 - gap, 0, z1 - gap), (x1 - gap, 0, z0 + gap)], (0, 1, 0), "wall_cream")

    for r, (z0, z1) in enumerate(rows):
        shift = 0.65 * (r % 2)
        for sign in (-1, 1):
            edges = [1.3] + [1.3 + shift + 1.3 * k for k in range(0, 8) if 1.6 < 1.3 + shift + 1.3 * k < GROUND_X - 0.4] + [GROUND_X]
            for k in range(len(edges) - 1):
                lo, hi = edges[k], edges[k + 1]
                if z0 >= PLATFORM_Z - 1e-6:  # under and beside the hall platform: only outside it
                    lo = max(lo, PLATFORM_HALF)
                elif z0 >= STEPS_Z - 1e-6:
                    lo = max(lo, 2.3)
                if hi - lo < 0.05:
                    continue
                tone = tuple(c * (0.92, 1.0)[(r * 3 + k * 5 + (0 if sign > 0 else 2)) % 7 < 3] for c in ROAD)
                x0, x1 = (lo, hi) if sign > 0 else (-hi, -lo)
                slab(x0, x1, z0, z1, tone)
    # the paved path, 2.6 m wide, from the street to the hall steps: two columns of lighter slabs
    depth = 0.9
    for col, (x0, x1) in enumerate(((-1.3, 0.0), (0.0, 1.3))):
        z = -0.45 * col
        k = 0
        while z < STEPS_Z - 1e-6:
            z0, z1 = max(z, 0.0), min(z + depth, STEPS_Z)
            if z1 - z0 > 0.05:
                slab(x0, x1, z0, z1, tuple(c * (1.08, 1.16)[(k + col) % 2] for c in ROAD))
            z += depth
            k += 1


# --- The gate (山门) ---

GATE_LOW = Roof(GATE_Z, 4.3, 2.1, eave=4.05, ridge=5.1, corner=0.5, curl=0.3)
GATE_UP = Roof(GATE_Z, 3.2, 1.55, eave=6.05, ridge=7.15, corner=0.4, curl=0.25)
GATE_FRONT, GATE_BACK = GATE_Z - 0.7, GATE_Z + 0.7  # the two rows of pillars
GATE_IN, GATE_OUT = 2.05, 3.1  # the inner pillars frame the 3.7 m opening, the outer ones end the gate
BEAM_Y0, BEAM_Y1 = 3.3, 3.6  # nothing hangs lower than 3.3 m inside the opening


def gate(kit):
    for z in (GATE_FRONT, GATE_BACK):
        for x in (-GATE_OUT, -GATE_IN, GATE_IN, GATE_OUT):
            pillar(kit, x, z, 0.0, BEAM_Y0)
        carved_beam(kit, -GATE_OUT - 0.2, GATE_OUT + 0.2, BEAM_Y0, BEAM_Y1, z - 0.15, z + 0.15, faces=(-1,) if z < GATE_Z else (1,))
    for x in (-GATE_OUT, -GATE_IN, GATE_IN, GATE_OUT):  # beams along z tie the rows together
        kit.box(x - 0.15, x + 0.15, BEAM_Y0, BEAM_Y1, GATE_FRONT, GATE_BACK, "deep_red")
    for z in (GATE_FRONT, GATE_BACK):  # plate under the brackets
        kit.box(-GATE_OUT - 0.3, GATE_OUT + 0.3, BEAM_Y1, BEAM_Y1 + 0.12, z - 0.22, z + 0.22, "wood_brown")
    xs = [-3.0 + 0.75 * i for i in range(9)]
    brackets(kit, GATE_LOW, xs, GATE_FRONT, -1, BEAM_Y1 + 0.12)
    brackets(kit, GATE_LOW, xs, GATE_BACK, 1, BEAM_Y1 + 0.12)
    # the side bays between the pillars: rendered walls with a red dado and a round window each side
    for s in (-1, 1):
        x0, x1 = (GATE_IN, GATE_OUT) if s > 0 else (-GATE_OUT, -GATE_IN)
        kit.box(x0, x1, 0.3, BEAM_Y0, GATE_FRONT + 0.15, GATE_BACK - 0.15, "wall_cream", omit=("y-", "y+", "x+" if s > 0 else "x-"))
        omit = ("y-", "y+", "x+", "x-")
        kit.box(x0, x1, 0.3, 1.0, GATE_FRONT + 0.12, GATE_FRONT + 0.15, "deep_red", omit=omit + ("z+",))
        kit.box(x0, x1, 0.3, 1.0, GATE_BACK - 0.15, GATE_BACK - 0.12, "deep_red", omit=omit + ("z-",))
        xc = (x0 + x1) / 2
        disc_window(kit, xc, 2.05, GATE_FRONT + 0.15 - 0.002, -1, 0.4)
        disc_window(kit, xc, 2.05, GATE_BACK - 0.15 + 0.002, 1, 0.4)
        inner = x0 if s > 0 else x1  # the face looking into the opening
        xi = inner
        kit.box(xi - (0.03 if s < 0 else 0), xi + (0.03 if s > 0 else 0), 0.3, 1.0, GATE_FRONT + 0.15, GATE_BACK - 0.15, "deep_red", omit=("y-", "y+", "z-", "z+", "x+" if s < 0 else "x-"))
    # the upper storey: a short walled band above the lower roof, a blank name board, two lattice windows
    uz0, uz1 = GATE_Z - 0.45, GATE_Z + 0.45
    kit.box(-2.6, 2.6, 4.5, 5.9, uz0, uz1, "wall_cream", omit=("y-", "y+"))
    for x in (-2.6, -1.4, 1.4, 2.6):
        kit.box(x - 0.08, x + 0.08, 4.5, 5.9, uz0 - 0.05, uz0, "deep_red", omit=("y-", "z+"))
        kit.box(x - 0.08, x + 0.08, 4.5, 5.9, uz1, uz1 + 0.05, "deep_red", omit=("y-", "z-"))
    for s in (-1, 1):
        lattice_window(kit, s * 2.0, 4.85, 5.65, 0.7, uz0, -1)
        lattice_window(kit, s * 2.0, 4.85, 5.65, 0.7, uz1, 1)
    kit.box(-1.2, 1.2, 4.77, 5.73, uz0 - 0.06, uz0, "gold", omit=("z+", "y-"))  # the name board: gold frame, blank deep red face
    kit.box(-1.08, 1.08, 4.89, 5.61, uz0 - 0.09, uz0 - 0.06, "deep_red", omit=("z+", "y-"))
    z = uz0 - 0.095
    for a, b, c, d in ((-0.95, 5.05, 0.95, 5.09), (-0.95, 5.41, 0.95, 5.45), (-0.95, 5.05, -0.91, 5.45), (0.91, 5.05, 0.95, 5.45)):
        kit.face([(a, b, z), (c, b, z), (c, d, z), (a, d, z)], (0, 0, -1), "gold")
    kit.box(-2.8, 2.8, 5.9, 6.02, uz0 - 0.15, uz0 + 0.1, "wood_brown")
    kit.box(-2.8, 2.8, 5.9, 6.02, uz1 - 0.1, uz1 + 0.15, "wood_brown")
    xs_up = [-2.4 + 0.8 * i for i in range(7)]
    brackets(kit, GATE_UP, xs_up, uz0 - 0.05, -1, 6.02)
    brackets(kit, GATE_UP, xs_up, uz1 + 0.05, 1, 6.02)
    GATE_LOW.build(kit)
    GATE_UP.build(kit)
    ridge_bar(kit, GATE_LOW, False)
    ridge_bar(kit, GATE_UP, True)
    doors(kit)


def doors(kit):
    """Two big red leaves standing open toward the street, hinged just in front of the inner pillars, 20 degrees past square."""
    for s in (-1, 1):
        hinge = (s * 1.8, GATE_FRONT - 0.2)
        swing = math.radians(20)
        d = (s * math.sin(swing), -math.cos(swing))
        end = (hinge[0] + d[0] * 1.2, hinge[1] + d[1] * 1.2)
        door_leaf(kit, hinge, end, 0.02, 3.05, (-s * math.cos(swing), -math.sin(swing)), cols=5, rows=10, thick=0.08)


def gate_walls(kit):
    """Low walls each side of the gate (x 3.1 to 7) and the walls along the forecourt to the hall (x = +-7)."""
    for s in (-1, 1):
        a, b = (GATE_OUT, WALL_X + 0.25) if s > 0 else (-WALL_X - 0.25, -GATE_OUT)
        wall(kit, "x", a, b, GATE_Z, -1)
        wall(kit, "z", GATE_Z - 0.25, HALL_WALL_Z + 0.25, s * WALL_X, -s)
        a, b = (HALL_HALF, WALL_X + 0.25) if s > 0 else (-WALL_X - 0.25, -HALL_HALF)
        wall(kit, "x", a, b, HALL_WALL_Z, -1)


# --- The hall front ---

HALL_PILLAR_Z = 13.65
HALL_LOW = Roof(15.2, 5.8, 3.2, eave=4.75, ridge=6.0, corner=0.65, curl=0.35, front_only=True)
HALL_UP = Roof(15.75, 4.9, 2.7, eave=7.15, ridge=8.45, corner=0.5, curl=0.3, front_only=True)
HALL_BEAM_Y0, HALL_BEAM_Y1 = 3.6, 3.95
UPPER_WALL_Z = 14.6


def hall(kit):
    # raised stone platform, three steps and a ramp each side
    with kit.tone(STONE):
        kit.box(-PLATFORM_HALF, PLATFORM_HALF, 0.0, PLATFORM_Y, PLATFORM_Z, GROUND_END, "wall_cream", omit=("y-", "y+", "z+"))
        kit.box(-2.0, 2.0, 0.0, 0.2, STEPS_Z, STEPS_Z + 0.3, "wall_cream", omit=("y-", "y+", "z+", "x-", "x+"))
        kit.box(-2.0, 2.0, 0.0, 0.4, STEPS_Z + 0.3, PLATFORM_Z, "wall_cream", omit=("y-", "y+", "z+", "x-", "x+"))
        for s in (-1, 1):
            a, b = (2.0, 2.3) if s > 0 else (-2.3, -2.0)
            kit.extrude([(STEPS_Z, 0.0), (PLATFORM_Z, 0.0), (PLATFORM_Z, PLATFORM_Y)], "x", a, b, "wall_cream", ends=("-", "+"))
    with kit.tone(0.74):
        kit.face([(-PLATFORM_HALF, PLATFORM_Y, PLATFORM_Z), (PLATFORM_HALF, PLATFORM_Y, PLATFORM_Z), (PLATFORM_HALF, PLATFORM_Y, GROUND_END), (-PLATFORM_HALF, PLATFORM_Y, GROUND_END)], (0, 1, 0), "wall_cream")
        kit.face([(-2.0, 0.2, STEPS_Z), (2.0, 0.2, STEPS_Z), (2.0, 0.2, STEPS_Z + 0.3), (-2.0, 0.2, STEPS_Z + 0.3)], (0, 1, 0), "wall_cream")
        kit.face([(-2.0, 0.4, STEPS_Z + 0.3), (2.0, 0.4, STEPS_Z + 0.3), (2.0, 0.4, PLATFORM_Z), (-2.0, 0.4, PLATFORM_Z)], (0, 1, 0), "wall_cream")
    # the front wall with the red doors and lattice windows
    zw = HALL_WALL_Z - 0.05
    kit.box(-HALL_HALF, HALL_HALF, PLATFORM_Y, HALL_BEAM_Y0, zw, zw + 0.3, "wall_cream", omit=("y-", "y+", "x-", "x+", "z+"))
    for s in (-1, 1):
        for c in (1.5, 3.0):  # the four side bays
            x0, x1 = (c, c + 1.5) if s > 0 else (-c - 1.5, -c)
            xc = (x0 + x1) / 2
            kit.box(x0, x1, PLATFORM_Y, 1.3, zw - 0.04, zw, "deep_red", omit=("y-", "x-", "x+", "z+"))
            lattice_window(kit, xc, 1.45, 3.15, 1.2, zw, -1)
    kit.box(-1.5, 1.5, PLATFORM_Y, 3.5, zw - 0.04, zw, "deep_red", omit=("y-", "x-", "x+", "z+"))
    for i in range(4):
        x0 = -1.4 + 0.7 * i
        door_leaf(kit, (x0, zw - 0.045), (x0 + 0.7, zw - 0.045), PLATFORM_Y + 0.03, 3.3, (0, -1), cols=3, rows=9, thick=0.07)
    lattice_window(kit, 0.0, 3.32, 3.58, 2.9, zw, -1)
    for x in (-HALL_HALF, -3.0, -1.5, 1.5, 3.0, HALL_HALF):
        pillar(kit, x, HALL_PILLAR_Z, PLATFORM_Y, HALL_BEAM_Y0, r=0.22, stone_h=0.25)
    carved_beam(kit, -HALL_HALF - 0.3, HALL_HALF + 0.3, HALL_BEAM_Y0, HALL_BEAM_Y1, HALL_PILLAR_Z - 0.15, HALL_PILLAR_Z + 0.15, faces=(-1,))
    kit.box(-HALL_HALF - 0.4, HALL_HALF + 0.4, HALL_BEAM_Y1, HALL_BEAM_Y1 + 0.14, HALL_PILLAR_Z - 0.25, HALL_PILLAR_Z + 0.25, "wood_brown")
    xs = [-4.5 + 0.75 * i for i in range(13)]
    brackets(kit, HALL_LOW, xs, HALL_PILLAR_Z, -1, HALL_BEAM_Y1 + 0.14)
    # the upper storey
    uz = UPPER_WALL_Z
    kit.box(-3.7, 3.7, 5.3, 6.8, uz, uz + 0.9, "wall_cream", omit=("y-", "y+", "x-", "x+", "z+"))
    for x in (-3.7, -1.85, 0.0, 1.85, 3.7):
        kit.box(x - 0.1, x + 0.1, 5.3, 6.8, uz - 0.06, uz, "deep_red", omit=("y-", "z+"))
    for s in (-1, 1):
        lattice_window(kit, s * 2.75, 5.7, 6.5, 1.1, uz, -1)
    kit.box(-3.9, 3.9, 6.8, 6.95, uz - 0.15, uz + 0.1, "wood_brown")
    brackets(kit, HALL_UP, [-3.6 + 0.6 * i for i in range(13)], uz - 0.05, -1, 6.95)
    cz = uz - 0.01
    kit.disc((0, 6.1, cz - 0.06), 0.62, -1, "gold", sides=16)
    kit.disc((0, 6.1, cz - 0.07), 0.5, -1, "deep_red", sides=16)
    kit.ring((0, 6.1, cz - 0.08), 0.28, 0.34, -1, "jade", sides=16)
    kit.disc((0, 6.1, cz - 0.08), 0.18, -1, "gold", sides=12)
    HALL_LOW.build(kit)
    HALL_UP.build(kit)
    ridge_bar(kit, HALL_LOW, False)
    ridge_bar(kit, HALL_UP, True)


# --- Stone lions and lanterns ---

LION_X, LION_Z = 3.05, 2.45


LION_GREY = (0.33, 0.36, 0.37)  # wall_cream -> a cool stone grey


def lion(kit, cx, cz, paw=1):
    """A chibi guardian lion (石狮) on a plinth, facing -z: stone-grey body, jade mane and tail, round pink-lined ears, a gold forehead disc,
    a red collar with gold studs and a bell. One front paw rests on a round ball (`paw` = +1 or -1 is the x side of it). Mirror-symmetric except the paw."""
    y = 0.4
    B = kit.ball
    with kit.tone(0.7):
        kit.box(cx - 0.55, cx + 0.55, 0.0, 0.12, cz - 0.6, cz + 0.6, "wall_cream", omit=("y-",))
        kit.box(cx - 0.45, cx + 0.45, 0.12, y, cz - 0.5, cz + 0.5, "wall_cream", omit=("y-",))
    with kit.tone(LION_GREY):
        B((cx, y + 0.33, cz + 0.08), (0.27, 0.33, 0.27), "wall_cream", sides=8, bands=4)  # body
        for s in (-1, 1):
            B((cx + s * 0.2, y + 0.16, cz + 0.12), (0.16, 0.16, 0.2), "wall_cream", sides=6, bands=4)  # haunches
        B((cx, y + 0.8, cz - 0.15), (0.31, 0.27, 0.26), "wall_cream", sides=8, bands=5)  # big round head
        B((cx, y + 0.7, cz - 0.37), (0.14, 0.1, 0.09), "wall_cream", sides=8, bands=4)  # muzzle
        for s in (-1, 1):
            B((cx + s * 0.2, y + 1.0, cz - 0.12), (0.075, 0.075, 0.05), "wall_cream", sides=6, bands=3)  # ears
            if s == paw:  # the raised paw on the ball
                kit.cylinder((cx + s * 0.13, y + 0.42, cz - 0.2), (cx + s * 0.13, y + 0.21, cz - 0.43), 0.07, 0.075, "wall_cream", sides=6)
                B((cx + s * 0.13, y + 0.21, cz - 0.44), (0.085, 0.05, 0.09), "wall_cream", sides=6, bands=3)
            else:
                kit.cylinder((cx + s * 0.13, y + 0.42, cz - 0.2), (cx + s * 0.13, y + 0.05, cz - 0.34), 0.07, 0.075, "wall_cream", sides=6)
                B((cx + s * 0.13, y + 0.045, cz - 0.37), (0.09, 0.05, 0.11), "wall_cream", sides=6, bands=3)
    with kit.tone(1.0):  # the ball under the paw: a plain symmetric gold sphere
        B((cx + paw * 0.13, y + 0.1, cz - 0.45), (0.1, 0.1, 0.1), "gold", sides=8, bands=5)
    with kit.tone(0.9):  # jade mane around the head, tuft on top, tail curl
        for k in range(9):
            a = math.radians(-35 + 250 * k / 8)
            B((cx + 0.35 * math.cos(a), y + 0.8 + 0.31 * math.sin(a), cz - 0.02), (0.1, 0.1, 0.1), "jade", sides=5, bands=3)
        for k, (dy, dz, r) in enumerate([(0.15, 0.4, 0.075), (0.28, 0.42, 0.07), (0.4, 0.38, 0.065)]):
            B((cx + paw * -0.02 * k, y + dy, cz + dz), (r, r, r), "jade", sides=6, bands=3)
    for s in (-1, 1):
        B((cx + s * 0.2, y + 1.0, cz - 0.16), (0.045, 0.045, 0.02), "pink", sides=6, bands=3)  # inner ear
        B((cx + s * 0.1, y + 0.8, cz - 0.395), (0.05, 0.05, 0.025), "steam_white", sides=5, bands=3)  # eye
        B((cx + s * 0.1, y + 0.8, cz - 0.415), (0.03, 0.03, 0.015), "cloth_dark", sides=4, bands=2)
        # the brow: a big swollen jade cloud over each eye, low at the nose and rising outward to a pointed horn. It stands out from the head
        # as a rounded lump (a grid of points between two edge curves, lifted off the surface in the middle). (bx, by) are measured from the
        # head's centre line and from eye height.
        def on_head(bx, by, lift):
            depth = math.sqrt(max(0.0, 1 - (bx / 0.31) ** 2 - (by / 0.27) ** 2))
            return (cx + s * bx, y + 0.8 + by, cz - 0.15 - 0.26 * depth - lift)

        upper = [(0.03, 0.115), (0.07, 0.16), (0.11, 0.185), (0.15, 0.2), (0.185, 0.235), (0.215, 0.185), (0.235, 0.135)]
        lower = [(0.03, 0.062), (0.07, 0.068), (0.11, 0.078), (0.15, 0.088), (0.185, 0.095), (0.215, 0.1), (0.235, 0.115)]
        rows = (0.0, 1 / 3, 2 / 3, 1.0)
        grid = []
        for i in range(len(upper)):
            along = math.sin(math.pi * (0.1 + 0.8 * i / (len(upper) - 1))) ** 0.6
            col = []
            for v in rows:
                bx = lower[i][0] + (upper[i][0] - lower[i][0]) * v
                by = lower[i][1] + (upper[i][1] - lower[i][1]) * v
                col.append(on_head(bx, by, 0.008 + 0.055 * along * math.sin(math.pi * v) ** 0.5))
            grid.append(col)
        head = (cx, y + 0.8, cz - 0.15)
        for i in range(len(upper) - 1):
            for j in range(len(rows) - 1):
                quad = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
                mid = [sum(p[k] for p in quad) / 4 for k in range(3)]
                kit.face(quad, tuple(mid[k] - head[k] for k in range(3)), "jade")
        B((cx + s * 0.05, y + 0.665, cz - 0.455), (0.016, 0.022, 0.012), "steam_white", sides=4, bands=2)  # fang
        B((cx + s * 0.035, y + 0.628, cz - 0.455), (0.014, 0.02, 0.012), "steam_white", sides=4, bands=2)  # lower tooth
    B((cx, y + 0.93, cz - 0.405), (0.045, 0.045, 0.012), "gold", sides=8, bands=3)  # forehead disc
    B((cx, y + 0.73, cz - 0.455), (0.06, 0.04, 0.03), "jade", sides=6, bands=3)  # nose
    B((cx, y + 0.64, cz - 0.43), (0.095, 0.035, 0.03), "cloth_dark", sides=6, bands=3)  # mouth
    kit.cylinder((cx, y + 0.46, cz - 0.03), (cx, y + 0.54, cz - 0.03), 0.27, 0.26, "deep_red", sides=10)  # collar
    B((cx, y + 0.43, cz - 0.3), (0.06, 0.065, 0.05), "deep_red", sides=8, bands=4)  # bell, the collar colour


def lions(kit):
    lion(kit, -LION_X, LION_Z, paw=1)  # each lion's ball is on the side toward the path
    lion(kit, LION_X, LION_Z, paw=-1)


def lanterns(kit):
    """Two red lanterns under the gate's front eave and two under the hall's, hooked to the roof."""
    for s in (-1, 1):
        x, z = s * 2.7, 2.6
        lantern(kit, x, GATE_LOW.under(x, z) + 0.02, z, 0.4)
        x, z = s * 2.25, 12.8
        lantern(kit, x, HALL_LOW.under(x, z) + 0.02, z, 0.5)


# --- The censer (香炉) ---

CENSER_RIM_OUT, CENSER_RIM_IN = 0.66, 0.52  # the opening is 1.04 m across
CENSER_RIM_TOP = 0.96


def censer(kit):
    """A round bronze censer on a low stone plinth: three short legs, two upright ears, a thick gold rim, sand inside.
    Bronze is stone_dark (with wood_brown bands); the sand is wall_cream. Origin on the ground at the centre; the sand top is at SAND_Y."""
    with kit.tone(0.5):  # the plinth: a darker lower step and a lighter upper one, so it reads against the paving
        kit.stack([((0, 0, 0), 0.74, "wall_cream"), ((0, 0.12, 0), 0.74, "wall_cream")], sides=16)
    with kit.tone(0.88):
        kit.stack([((0, 0.12, 0), 0.64, "wall_cream"), ((0, 0.24, 0), 0.62, "wall_cream")], sides=16)
    for k in range(3):  # three short legs under the belly
        a = math.radians(90 + 120 * k)
        x, z = 0.4 * math.cos(a), 0.4 * math.sin(a)
        kit.cylinder((x, 0.24, z), (x * 0.92, 0.52, z * 0.92), 0.085, 0.06, "stone_dark", sides=6)
    kit.stack(
        [
            ((0, 0.44, 0), 0.24, "stone_dark"),
            ((0, 0.5, 0), 0.44, "wood_brown"),
            ((0, 0.56, 0), 0.54, "stone_dark"),
            ((0, 0.62, 0), 0.6, "wood_brown"),
            ((0, 0.66, 0), 0.63, "stone_dark"),
            ((0, 0.74, 0), 0.65, "wood_brown"),
            ((0, 0.78, 0), 0.65, "stone_dark"),
            ((0, 0.86, 0), 0.64, "stone_dark"),
        ],
        sides=16,
        caps=(True, False),
    )
    for k in range(16):  # a row of gold studs around the belly
        a = 2 * math.pi * (k + 0.5) / 16
        c = (0.636 * math.cos(a), 0.7, 0.636 * math.sin(a))
        kit.stud(c, (-math.sin(a), 0, math.cos(a)), (0, 1, 0), (math.cos(a), 0, math.sin(a)), 0.035, 0.03, "gold")
    kit.stack(  # the thick gold rim
        [((0, 0.83, 0), 0.64, "gold"), ((0, 0.86, 0), CENSER_RIM_OUT, "gold"), ((0, CENSER_RIM_TOP, 0), CENSER_RIM_OUT, "gold")],
        sides=16,
        caps=(False, False),
    )
    for k in range(16):  # the rim's top, flat
        a, b = 2 * math.pi * k / 16, 2 * math.pi * (k + 1) / 16
        kit.face(
            [
                (CENSER_RIM_IN * math.cos(a), CENSER_RIM_TOP, CENSER_RIM_IN * math.sin(a)),
                (CENSER_RIM_OUT * math.cos(a), CENSER_RIM_TOP, CENSER_RIM_OUT * math.sin(a)),
                (CENSER_RIM_OUT * math.cos(b), CENSER_RIM_TOP, CENSER_RIM_OUT * math.sin(b)),
                (CENSER_RIM_IN * math.cos(b), CENSER_RIM_TOP, CENSER_RIM_IN * math.sin(b)),
            ],
            (0, 1, 0),
            "gold",
        )
    kit.stack(  # the inside wall, from the rim down to the sand (rings top to bottom so it faces the middle)
        [((0, CENSER_RIM_TOP, 0), CENSER_RIM_IN, "stone_dark"), ((0, SAND_Y, 0), CENSER_RIM_IN, "stone_dark")],
        sides=16,
        caps=(False, False),
    )
    sides = 16
    kit.face(  # the sand
        [(CENSER_RIM_IN * math.cos(2 * math.pi * k / sides), SAND_Y, CENSER_RIM_IN * math.sin(2 * math.pi * k / sides)) for k in range(sides)],
        (0, 1, 0),
        "wall_cream",
    )
    for s in (-1, 1):  # two upright ears, loops standing on the rim in the plane through the middle
        outline = [
            (0.5, 0.88), (0.5, 1.05), (0.56, 1.17), (0.68, 1.17), (0.74, 1.05), (0.74, 0.88),
            (0.67, 0.88), (0.67, 1.03), (0.645, 1.08), (0.595, 1.08), (0.57, 1.03), (0.57, 0.88),
        ]  # fmt: skip
        outline = [(s * u, v) for u, v in outline]
        kit.extrude(outline, "z", -0.045, 0.045, "stone_dark", ends=("-", "+"))
        kit.box(s * 0.62 - 0.12, s * 0.62 + 0.12, 1.17, 1.2, -0.055, 0.055, "gold")
