"""One 20 m piece of street: a road of three columns of large stone slabs, covered drains, kerbs and the stone pavements.

Game axes: the street runs along +Z from z = 0 to 20, x = 0 is the middle of the road, y = 0 is the road surface.
The road is three columns of granite flagstones, one per lane (centred on x = -1.4, 0 and +1.4). Inside a column the slabs
run right across it, 0.6 to 1.1 m long, and the cross joints of neighbouring columns are staggered. The columns are told
apart by long dark joints along Z. Everything repeats inside the 20 m (the slab pattern every 5 m, the pavement every 4 m, drain slabs every 2 m),
so two pieces placed end to end show no seam.

The five-foot-way floor (the pavement) is the same stone: two strips 0.5 m wide, the texture at 0.8 scale (4 m of pavement per painted stretch,
which still divides 20 m).

The material is `street`, with its own texture env/street_chunk.png (512 x 512 px, painted here with numpy and a fixed
seed, no outside image): one painted 5 m stretch for each of the three columns (100 px per metre across, 102.4 along, so
the 5 m fills the texture's height and it repeats exactly), and the 16 palette swatches (16 px each, same 4 x 4 layout)
at the top right for the kerbs, drains and the five-foot-way floors. Each road quad shows one column's 5 m stretch once.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

from common import GRID, PALETTE, SWATCH_PX, out_dir, reset_scene  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

LENGTH = 20.0
ROAD_EDGE = 2.4  # the kerb line, 4.8 m road
WALK_EDGE = 3.4  # the shophouse fronts
WALK_TOP = 0.12  # the five-foot-way floor stands this high above the road
DRAIN_DEPTH = 0.06
DRAIN_INNER = 2.12  # the road ends here; the covered drain runs from here to the kerb
SLAB_PERIOD, SLAB_GAP = 2.0, 0.1

# --- the road columns ---
PERIOD = 5.0  # the painted stretch; 4 of them make the 20 m
WALK_SCALE = 0.8  # the pavement shows the road texture smaller: 1 m of pavement is 1.25 m of texture
WALK_PERIOD = PERIOD * WALK_SCALE  # 4 m of pavement per painted stretch
WALK_STRIP = 0.5  # width of each of the two pavement strips
COLUMN_EDGES = (-DRAIN_INNER, -0.7, 0.7, DRAIN_INNER)  # left, middle, right lane column
# where the cross joints sit (metres along the 5 m stretch, it wraps round); neighbours never line up
JOINTS = (
    (0.35, 1.2, 1.85, 2.8, 3.55, 4.3),
    (0.65, 1.5, 2.3, 3.25, 4.05, 4.6),
    (0.1, 0.95, 1.9, 2.65, 3.6, 4.4),
)

# --- the texture ---
TEX = 512
PX_X, PX_Z = 100.0, TEX / PERIOD  # pixels per metre across and along
REGION_X = (0, 148, 296)  # where each column's stretch starts, in pixels from the left
SWATCH_X = 448  # the 4 x 4 palette swatches sit at the top right, from here
SEED = 20261219
STONE = ("roof_slate", "stone_dark", "wall_cream")  # the stone is a muted mix of these
STONE_MIX = (0.52, 0.28, 0.20)
JOINT = ("cloth_dark", "stone_dark")
CROSS_JOINT_HALF, LONG_JOINT_HALF = 0.016, 0.028  # half widths, metres: the long joints are wider and darker


def rgb(name):
    hex_color = dict(PALETTE)[name]
    return np.array([int(hex_color[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def swatch_uv(swatch):
    """The centre of a palette swatch in the street texture, as (u, v) with v up."""
    return (SWATCH_X + (swatch % GRID + 0.5) * SWATCH_PX) / TEX, 1 - ((swatch // GRID + 0.5) * SWATCH_PX) / TEX


def paint_column(index, rng):
    """One column's 5 m stretch as float rgb, shape (TEX, width, 3), row 0 = z 0. Wraps exactly along z."""
    width_m = COLUMN_EDGES[index + 1] - COLUMN_EDGES[index]
    width = int(round(width_m * PX_X))
    z = ((np.arange(TEX) + 0.5) / PX_Z)[:, None]  # (TEX, 1) metres along
    x = ((np.arange(width) + 0.5) / PX_X)[None, :]  # (1, width) metres from the column's left edge
    joints = np.array(JOINTS[index])
    n = len(joints)
    # the cross joints are a little uneven: the line wanders by a few millimetres across the column
    wander = 0.007 * np.sin(2 * math.pi * x / 0.9 + index) + 0.004 * np.sin(2 * math.pi * x / 0.37 + 2 * index)
    zw = (z - wander) % PERIOD
    slab = (np.searchsorted(joints, zw.ravel(), side="right").reshape(zw.shape) - 1) % n  # slab each pixel is in
    start = joints[slab] - np.where(zw < joints[0], PERIOD, 0.0)
    nxt = joints[(slab + 1) % n] + np.where(slab == n - 1, PERIOD, 0.0)
    nxt = np.where(zw < joints[0], joints[0], nxt)
    length = nxt - start
    t = zw - start
    across_joint = np.minimum(t, length - t)

    # a tone for each slab: warm grey-brown, mixed from three palette colours, a little different slab to slab
    mix = np.array(STONE_MIX)[None, :] + rng.normal(0, 0.05, (n, 3))
    mix = np.clip(mix, 0.05, None)
    mix /= mix.sum(axis=1, keepdims=True)
    tones = sum(mix[:, k : k + 1] * rgb(name)[None, :] for k, name in enumerate(STONE))
    tones *= rng.uniform(0.9, 1.08, (n, 1))
    colour = tones[slab]

    # worn smooth: lighter in the middle of each slab, darker and rounder toward the joints
    cx = (x - width_m / 2) / (width_m / 2)
    cz = 2 * t / length - 1
    centre = 1 - np.clip(0.5 * cx**2 + 0.5 * cz**2, 0, 1)
    lift = 0.13 * centre**1.2
    # slow patches of tone, repeating exactly along the 5 m
    patch = np.zeros(zw.shape)
    for k in range(6):
        fz, fx, phase = rng.integers(1, 5), rng.uniform(0.6, 2.4), rng.uniform(0, 2 * math.pi)
        patch = patch + rng.uniform(0.01, 0.025) * np.sin(2 * math.pi * fz * z / PERIOD + 2 * math.pi * fx * x / width_m + phase)
    colour = colour * (1 + patch[..., None]) + lift[..., None] * (rgb("wall_cream") - colour) * 0.55
    # the slab edges are rounded off: a darker band beside every joint
    colour *= (1 - 0.16 * (1 - smooth(0.0, 0.05, across_joint)))[..., None]
    edge = np.minimum(x, width_m - x)
    colour *= (1 - 0.18 * (1 - smooth(0.0, 0.06, edge)))[..., None]

    # a few hairline cracks, drawn as short wandering lines inside a slab (wrapped along z)
    crack = np.zeros(zw.shape)
    pz, px = np.broadcast_arrays(z, x)
    for _ in range(2):
        k = int(rng.integers(0, n))
        length_k = joints[(k + 1) % n] + (PERIOD if k == n - 1 else 0) - joints[k]
        cz0 = joints[k] + length_k * rng.uniform(0.25, 0.75)
        cx0 = width_m * rng.uniform(0.25, 0.75)
        angle = rng.uniform(0, math.pi)
        points = [(cz0, cx0)]
        for _ in range(7):
            angle += rng.normal(0, 0.45)
            step = rng.uniform(0.04, 0.09)
            points.append((points[-1][0] + step * math.cos(angle), points[-1][1] + step * math.sin(angle)))
        for (za, xa), (zb, xb) in zip(points, points[1:]):
            for shift in (-PERIOD, 0.0, PERIOD):
                dz, dx = zb - za, xb - xa
                seg = dz * dz + dx * dx
                u = np.clip(((pz - za - shift) * dz + (px - xa) * dx) / seg, 0, 1)
                d = np.hypot(pz - za - shift - u * dz, px - xa - u * dx)
                crack = np.maximum(crack, 1 - smooth(0.0016, 0.0055, d))
    colour *= (1 - 0.42 * crack)[..., None]

    # faint speckle and a few tiny pits
    colour *= (1 + rng.normal(0, 0.022, zw.shape + (1,)))
    pits = rng.random(zw.shape) < 0.0035
    colour *= np.where(pits, 0.8, 1.0)[..., None]

    # the joints themselves
    joint_colour = 0.5 * rgb(JOINT[0]) + 0.5 * rgb(JOINT[1])
    cross = 1 - smooth(CROSS_JOINT_HALF * 0.55, CROSS_JOINT_HALF * 1.25, across_joint)
    half = LONG_JOINT_HALF + 0.004 * np.sin(2 * math.pi * z / PERIOD * 2 + index)
    long_ = 1 - smooth(half * 0.55, half * 1.1, edge)
    colour = colour * (1 - 0.92 * cross[..., None]) + joint_colour * 0.92 * cross[..., None]
    colour = colour * (1 - long_[..., None]) + joint_colour * 0.55 * long_[..., None]
    return np.clip(colour, 0, 1)


def paint_texture():
    """The texture as float rgb rows, top row first."""
    rng = np.random.default_rng(SEED)
    image = np.tile(0.5 * rgb(JOINT[0]) + 0.5 * rgb(JOINT[1]), (TEX, TEX, 1)) * 0.55
    for index in range(3):
        column = paint_column(index, rng)
        image[:, REGION_X[index] : REGION_X[index] + column.shape[1]] = column
    for i, (name, _) in enumerate(PALETTE):
        y, x = (i // GRID) * SWATCH_PX, SWATCH_X + (i % GRID) * SWATCH_PX
        image[y : y + SWATCH_PX, x : x + SWATCH_PX] = rgb(name)
    return image


def write_texture(assets):
    """env/street_chunk.png, rebuilt byte for byte (no dates in it); returns the loaded Blender image."""
    pixels = paint_texture()[::-1]  # Blender counts rows from the bottom
    rgba = np.concatenate([pixels, np.ones((TEX, TEX, 1))], axis=2)
    image = bpy.data.images.new("street_chunk", TEX, TEX)
    image.pixels.foreach_set(rgba.astype(np.float32).ravel())
    path = assets / "env" / "street_chunk.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)
    image = bpy.data.images.load(str(path))
    image.name = "street_chunk"
    return image


def street_material(assets):
    """The one material, `street`: the texture times the baked shading, like the palette material."""
    image = write_texture(assets)
    material = bpy.data.materials.new("street")
    material.use_backface_culling = True
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.85
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    texture.interpolation = "Linear"
    texture.extension = "REPEAT"
    shade = nodes.new("ShaderNodeVertexColor")
    shade.layer_name = "shade"
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    links.new(texture.outputs["Color"], mix.inputs[6])
    links.new(shade.outputs["Color"], mix.inputs[7])
    links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return material


UP, DOWN = (0, 1, 0), (0, -1, 0)


def quad(kit, x0, x1, y, z0, z1, swatch):
    kit.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], UP, swatch)


def set_uvs(obj, swatches, road_faces, walk_faces):
    """Flat faces sit in their palette swatch; each road quad shows its column's painted stretch once."""
    mesh = obj.data
    uv = mesh.uv_layers["UVMap"]
    for polygon, swatch in zip(mesh.polygons, swatches):
        if polygon.index in walk_faces:
            strip, z0 = walk_faces[polygon.index]
            for loop in polygon.loop_indices:
                co = mesh.vertices[mesh.loops[loop].vertex_index].co
                x = abs(co.x)
                if strip == 0:  # next to the kerb: the middle column's right-hand edge is the outer edge of this strip
                    right = REGION_X[1] + round((COLUMN_EDGES[2] - COLUMN_EDGES[1]) * PX_X)
                    u_px = right - (ROAD_EDGE + WALK_STRIP - x) / WALK_SCALE * PX_X
                else:  # beyond it: the right column's left-hand edge is the inner edge of this strip
                    u_px = REGION_X[2] + (x - ROAD_EDGE - WALK_STRIP) / WALK_SCALE * PX_X
                uv.data[loop].uv = (u_px / TEX, 1 - (-co.y - z0) / WALK_PERIOD)
            continue
        if polygon.index not in road_faces:
            for loop in polygon.loop_indices:
                uv.data[loop].uv = swatch_uv(swatch)
            continue
        column, x_left, z0 = road_faces[polygon.index]
        for loop in polygon.loop_indices:
            co = mesh.vertices[mesh.loops[loop].vertex_index].co  # Blender axes: x, -z, y
            u = (REGION_X[column] + (co.x - x_left) * PX_X) / TEX
            v = 1 - (-co.y - z0) / PERIOD
            uv.data[loop].uv = (u, v)


def build_street(material):
    kit = Kit()
    walk_faces = {}  # polygon index -> (strip, z where the stretch starts)
    road_faces = {}  # polygon index -> (column, x of the column's left edge, z where the stretch starts)
    for column in range(3):  # the road: three columns, each four 5 m stretches of the painted texture
        x0, x1 = COLUMN_EDGES[column], COLUMN_EDGES[column + 1]
        for k in range(int(LENGTH / PERIOD)):
            road_faces[len(kit.faces)] = (column, x0, k * PERIOD)
            quad(kit, x0, x1, 0.0, k * PERIOD, (k + 1) * PERIOD, "stone_dark")

    for side in (-1, 1):

        def x_range(a, b):
            return (min(side * a, side * b), max(side * a, side * b))

        # covered drain: a dark channel with stone slabs laid across it, a gap between slabs
        x0, x1 = x_range(DRAIN_INNER, ROAD_EDGE)
        quad(kit, x0, x1, -DRAIN_DEPTH, 0.0, LENGTH, "cloth_dark")
        for k in range(int(LENGTH / SLAB_PERIOD)):
            z = k * SLAB_PERIOD
            quad(kit, x0, x1, 0.0, z + SLAB_GAP / 2, z + SLAB_PERIOD - SLAB_GAP / 2, "wood_brown")
        # the drain's inner wall (faces the middle of the road... into the drain) and the kerb face
        inner = side * DRAIN_INNER
        kit.face(
            [(inner, -DRAIN_DEPTH, 0), (inner, 0, 0), (inner, 0, LENGTH), (inner, -DRAIN_DEPTH, LENGTH)],
            (side, 0, 0),
            "stone_dark",
        )
        edge = side * ROAD_EDGE
        down_side = (-side, 0, 0)
        kit.face([(edge, -DRAIN_DEPTH, 0), (edge, 0, 0), (edge, 0, LENGTH), (edge, -DRAIN_DEPTH, LENGTH)], down_side, "stone_dark")
        kit.face([(edge, 0, 0), (edge, WALK_TOP, 0), (edge, WALK_TOP, LENGTH), (edge, 0, LENGTH)], down_side, "roof_slate")
        # the pavement: stone slabs again, the same texture at 0.8 scale, two strips 0.5 m wide (the middle column's pattern
        # next to the kerb, the right column's beyond it), so the cross joints of the two strips stagger
        for strip, (a0, a1) in enumerate(((ROAD_EDGE, ROAD_EDGE + 0.5), (ROAD_EDGE + 0.5, WALK_EDGE))):
            t0, t1 = x_range(a0, a1)
            for k in range(int(LENGTH / WALK_PERIOD)):
                walk_faces[len(kit.faces)] = (strip, k * WALK_PERIOD)
                quad(kit, t0, t1, WALK_TOP, k * WALK_PERIOD, (k + 1) * WALK_PERIOD, "stone_dark")
    obj = kit.finish("street_chunk", material)
    set_uvs(obj, kit.swatches, road_faces, walk_faces)


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    build_street(street_material(assets))
    deliver(
        assets / "env" / "street_chunk.glb",
        max_tris=500,
        size=(400, 1100),
        views={
            "top.png": dict(direction=(0, 1, -0.002), centre=(0, 0, 10), width=21.5),
            "front.png": dict(direction=(0, 0.25, -1), centre=(0, 0, 10), width=8.0, size=(560, 400)),
            "side.png": dict(direction=(1, 0.5, 0), centre=(0, 0, 10), width=22.0, size=(1100, 400)),
        },
        exactly={"z": (0.0, LENGTH)},
        inside={"x": (-WALK_EDGE, WALK_EDGE), "y": (-DRAIN_DEPTH, WALK_TOP)},
        one_mesh=True,
        materials=["street"],
        max_texture=512,
        notes=[
            "Facing: no front; the piece runs along +Z, up is +Y.",
            "Origin: x = 0 (middle of the road), y = 0 (road surface), z = 0 (start of the piece); the piece runs to z = 20.",
            "Road: three columns of large stone slabs (x -2.12 to -0.7, -0.7 to 0.7, 0.7 to 2.12), no lane dashes; cross joints staggered between columns.",
            "Material `street` (not `palette`), texture env/street_chunk.png, 512 x 512 px, also embedded in the .glb: three painted 5 m stretches (one per column) and the 16 palette swatches at the top right.",
            "Seam: the ends match; the slab pattern repeats every 5 m, drain slabs every 2 m; all divide 20 m.",
            "Pavement (x +-2.4 to +-3.4, y 0.12): stone slabs about 0.5 to 0.9 m long, two staggered strips 0.5 m wide, from the same texture (no second texture); the kerb face stays a palette swatch.",
        ],
    )
