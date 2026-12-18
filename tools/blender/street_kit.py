"""Shared by the street kit scripts (shophouses, street piece, lantern, stalls, firecrackers).

Everything here is written in the game's axes: x across the street, y up, z along the street (+Z is where the runner
looks). `to_blender` turns a point into Blender's axes (x, -z, y), so the exporter gives the same axes back in the .glb.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import (  # noqa: E402
    OUT,
    SWATCH,
    MeshBuilder,
    check_glb,
    export_glb,
    setup_pictures,
    take_picture,
)

LAYERS = 6  # how many depths a glyph's strokes are spread over, so crossing strokes never share a plane
LAYER_STEP = 0.002


def to_blender(p):
    """A game point (x, y up, z along the street) as a Blender point."""
    return (p[0], -p[2], p[1])


def lift(axis, u, v, a):
    """A 2D outline point (u, v) at depth `a` along `axis`, as a game point."""
    return {"x": (a, v, u), "y": (u, a, v), "z": (u, v, a)}[axis]


class Kit(MeshBuilder):
    """Flat-shaded parts with a colour per face; every face has its own points, so edges stay crisp."""

    def face(self, points, outward, swatch):
        """One polygon of game points, wound so that it faces `outward`."""
        pts = [Vector(p) for p in points]
        normal = Vector()
        for i, a in enumerate(pts):
            b = pts[(i + 1) % len(pts)]
            normal += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        if normal.dot(Vector(outward)) < 0:
            pts.reverse()
        start = len(self.verts)
        self.verts += [to_blender(p) for p in pts]
        self.weights += [{}] * len(pts)
        self.faces.append(tuple(range(start, start + len(pts))))
        self.swatches.append(SWATCH[swatch])
        self.materials.append(0)

    def box(self, x0, x1, y0, y1, z0, z1, swatch, top=None, bottom=None, omit=()):
        """An axis-aligned box. `omit` lists faces to leave out: 'x-', 'x+', 'y-', 'y+', 'z-', 'z+'."""
        corners = {
            "x-": ([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0), swatch),
            "x+": ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), swatch),
            "y-": ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), bottom or swatch),
            "y+": ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0), top or swatch),
            "z-": ([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1), swatch),
            "z+": ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), swatch),
        }
        for name, (points, outward, colour) in corners.items():
            if name not in omit:
                self.face(points, outward, colour)

    def extrude(self, outline, axis, a0, a1, swatch, ends=("-", "+"), side=None, walls=True):
        """A polygon `outline` of (u, v) points, pushed from depth a0 to a1 along `axis`.

        axis 'x': u = z, v = y; axis 'y': u = x, v = z; axis 'z': u = x, v = y. `ends` picks which end caps to build,
        `side` is the colour of the walls (default: `swatch`), `walls=False` leaves them out.
        """
        n = len(outline)
        area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n))
        sign = 1 if area > 0 else -1
        direction = lift(axis, 0, 0, 1)
        if "-" in ends:
            self.face([lift(axis, u, v, a0) for u, v in outline], tuple(-d for d in direction), swatch)
        if "+" in ends:
            self.face([lift(axis, u, v, a1) for u, v in outline], direction, swatch)
        for i in range(n if walls else 0):
            (u0, v0), (u1, v1) = outline[i], outline[(i + 1) % n]
            if abs(u1 - u0) + abs(v1 - v0) < 1e-6:
                continue
            outward = lift(axis, sign * (v1 - v0), -sign * (u1 - u0), 0)
            self.face(
                [lift(axis, u0, v0, a0), lift(axis, u1, v1, a0), lift(axis, u1, v1, a1), lift(axis, u0, v0, a1)],
                outward,
                side or swatch,
            )

    def bar(self, p0, p1, width, a0, a1, swatch, axis="z", ends=("-",)):
        """A straight stroke from (u, v) p0 to p1, `width` wide, pushed from a0 to a1 (a glyph stroke or a rail)."""
        du, dv = p1[0] - p0[0], p1[1] - p0[1]
        length = math.hypot(du, dv)
        nu, nv = -dv / length * width / 2, du / length * width / 2
        outline = [
            (p0[0] + nu, p0[1] + nv),
            (p0[0] - nu, p0[1] - nv),
            (p1[0] - nu, p1[1] - nv),
            (p1[0] + nu, p1[1] + nv),
        ]
        self.extrude(outline, axis, a0, a1, swatch, ends=ends)

    def cylinder(self, base, top, r0, r1, swatch, sides=8, caps=(True, True), swatches=None):
        """A (cone) cylinder from `base` to `top` (game points), standing or lying. Ring order is base -> top."""
        rings = [(to_blender(base), r0, r0, {}, swatch), (to_blender(top), r1, r1, {}, swatches[1] if swatches else swatch)]
        self.tube(rings, sides, caps)

    def stack(self, rings, sides=8, caps=(True, True)):
        """Rings (game centre, radius, colour of the band that follows) from bottom to top, standing upright."""
        self.tube([(to_blender(c), r, r, {}, s) for c, r, s in rings], sides, caps, upright=True)

    def ball(self, centre, radii, swatch, sides=8, bands=5):
        """An ellipsoid with game radii (x, y, z)."""
        self.ellipsoid(to_blender(centre), (radii[0], radii[2], radii[1]), {}, swatch, sides, bands)

    def finish(self, name, material):
        return self.build(name, [material])


class Glyph:
    """A character made of strokes (thin prisms) on a flat face, for the signboards. Written on a unit square, u to the
    viewer's right, v up; crossing strokes sit at slightly different depths so no two faces share a plane."""

    def __init__(self, kit, place, width, height, stroke, depth=0.022, swatch="gold"):
        """`place(u, v, a)` maps the glyph's unit square (and a depth, away from the board) to a game point."""
        self.kit, self.place = kit, place
        self.width, self.height, self.stroke, self.depth, self.swatch = width, height, stroke, depth, swatch
        self.boxes = []  # (u0, v0, u1, v1, layer)

    def _layer(self, bounds):
        used = {b[4] for b in self.boxes if not (bounds[2] < b[0] or b[2] < bounds[0] or bounds[3] < b[1] or b[3] < bounds[1])}
        layer = next(i for i in range(LAYERS) if i not in used)
        self.boxes.append((*bounds, layer))
        return layer

    def line(self, u0, v0, u1, v1, thickness=1.0):
        w, h = self.width, self.height
        pad = self.stroke * thickness / 2
        bounds = (
            min(u0, u1) * w - pad,
            min(v0, v1) * h - pad,
            max(u0, u1) * w + pad,
            max(v0, v1) * h + pad,
        )
        layer = self._layer(bounds)
        a1 = self.depth + layer * LAYER_STEP
        # the stroke is drawn in the board's own plane (metres), then placed
        du, dv = (u1 - u0) * w, (v1 - v0) * h
        length = math.hypot(du, dv)
        nu, nv = -dv / length * self.stroke * thickness / 2, du / length * self.stroke * thickness / 2
        # extend the ends a little so strokes meet without a gap
        ext_u, ext_v = du / length * self.stroke * 0.35, dv / length * self.stroke * 0.35
        c0 = (u0 * w - ext_u, v0 * h - ext_v)
        c1 = (u1 * w + ext_u, v1 * h + ext_v)
        outline = [(c0[0] + nu, c0[1] + nv), (c0[0] - nu, c0[1] - nv), (c1[0] - nu, c1[1] - nv), (c1[0] + nu, c1[1] + nv)]
        self._prism(outline, a1)

    def _prism(self, outline, a1):
        kit = self.kit
        n = len(outline)
        area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n))
        sign = 1 if area > 0 else -1
        p = lambda uv, a: self.place(uv[0], uv[1], a)  # noqa: E731
        front = [p(o, a1) for o in outline]
        kit.face(front, self._normal(0, 0, 1), self.swatch)
        for i in range(n):
            (u0, v0), (u1, v1) = outline[i], outline[(i + 1) % n]
            out = self._normal(sign * (v1 - v0), -sign * (u1 - u0), 0)
            kit.face([p((u0, v0), 0), p((u1, v1), 0), p((u1, v1), a1), p((u0, v0), a1)], out, self.swatch)

    def _normal(self, du, dv, da):
        """The game-space direction of a step (du, dv, da) in glyph space."""
        o = Vector(self.place(0, 0, 0))
        return tuple(Vector(self.place(du, dv, da)) - o)

    def box(self, u0, v0, u1, v1, thickness=1.0):
        """A hollow rectangle (like 口) from four strokes."""
        for a, b in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
            self.line(*a, *b, thickness=thickness)


def deliver(path, max_tris, views, size=(560, 560), **checks):
    """Export `path`, check it against the contract, and take the pictures.

    `views`: {file name: dict(direction=(from the model to the camera), centre=..., width=..., size=optional)}, in game axes.
    """
    export_glb(path, animated=False)
    check_glb(path, max_tris=max_tris, **{"materials": ["palette"], **checks})
    setup_pictures(size)
    scene = bpy.context.scene
    for file, view in views.items():
        scene.render.resolution_x, scene.render.resolution_y = view.get("size", size)
        take_picture(OUT / path.stem / file, to_blender(view["direction"]), to_blender(view["centre"]), view["width"])
