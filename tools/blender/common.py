"""Shared by every build script: arguments, palette, material, mesh building, export, pictures, checks."""

import json
import math
from contextlib import contextmanager
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

FPS = 30
OUT = Path(__file__).resolve().parent / "out"

# The 16 palette colours in swatch order (left to right, top to bottom).
PALETTE = [
    ("night_navy", "1b2140"),
    ("lantern_red", "d8342b"),
    ("deep_red", "8e1c17"),
    ("gold", "f2b544"),
    ("amber_light", "ff9a3c"),
    ("jade", "3f9b7a"),
    ("roof_slate", "4b4f57"),
    ("pink", "f28aa0"),
    ("stone_dark", "7a4a2e"),
    ("wall_cream", "f3e6d3"),
    ("wood_brown", "5c3a26"),
    ("skin_light", "f5c9a0"),
    ("skin_tan", "d9a06f"),
    ("hair_black", "2a1c17"),
    ("cloth_dark", "2f2a33"),
    ("steam_white", "fdf8ef"),
]
SWATCH = {name: i for i, (name, _) in enumerate(PALETTE)}
SWATCH_PX = 16
GRID = 4

# Baked corner shading: how far it reaches (metres) and how dark it may get.
AO_REACH = 0.14
AO_DARKEST = 0.5
AO_RAYS = 64


def out_dir():
    """The folder given after `-- --out`."""
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if len(args) != 2 or args[0] != "--out":
        raise SystemExit("usage: … --python build_<name>.py -- --out public/assets")
    return Path(args[1]).resolve()


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def _linear(hex_color):
    def channel(i):
        c = int(hex_color[i : i + 2], 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(channel(i) for i in (0, 2, 4)) + (1.0,)


def write_palette(assets):
    """Write palette.png, a 4 x 4 grid of flat swatches."""
    size = SWATCH_PX * GRID
    image = bpy.data.images.new("palette", size, size)
    pixels = [0.0] * (size * size * 4)
    for y in range(size):
        for x in range(size):
            row = GRID - 1 - y // SWATCH_PX  # Blender counts rows from the bottom
            hex_color = PALETTE[row * GRID + x // SWATCH_PX][1]
            at = (y * size + x) * 4
            pixels[at : at + 4] = [int(hex_color[i : i + 2], 16) / 255 for i in (0, 2, 4)] + [1.0]
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(assets / "palette.png")
    image.file_format = "PNG"
    assets.mkdir(parents=True, exist_ok=True)
    image.save()
    bpy.data.images.remove(image)


def palette_material(assets):
    """The one shared material: palette texture x baked shading."""
    write_palette(assets)
    material = bpy.data.materials.new("palette")
    material.use_backface_culling = True  # else the game draws both sides of every face
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.85
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(assets / "palette.png"))
    texture.image.name = "palette"
    texture.interpolation = "Closest"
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


def ember_material():
    """Glowing joss stick tips."""
    material = bpy.data.materials.new("ember")
    material.use_backface_culling = True  # else the game draws both sides of every face
    material.use_nodes = True
    bsdf = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = _linear(dict(PALETTE)["amber_light"])
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Emission Color"].default_value = color
    bsdf.inputs["Emission Strength"].default_value = 1.0
    return material


class MeshBuilder:
    """Collects simple rounded parts into one mesh. Each vertex has bone weights, each face a swatch."""

    def __init__(self, scale=1.0, detail=1.0, origin=(0.0, 0.0, 0.0)):
        """`detail` below 1 uses fewer sides per part, for models with a small triangle budget.

        `origin` (metres) is where the person stands: every point is moved there after scaling.
        """
        self.scale = scale
        self.detail = detail
        self.origin = Vector(origin)
        self.verts, self.weights = [], []
        self.faces, self.swatches, self.materials = [], [], []
        self._matrix = None  # set by `placed`
        self._rigid = None

    @contextmanager
    def placed(self, matrix, rigid=None, detail=None):
        """Build parts somewhere else: points go through `matrix` (in 1.1 m units, before scaling).

        `rigid(weights)` replaces each part's bone weights; `detail` replaces the level of detail.
        """
        saved = self._matrix, self._rigid, self.detail
        self._matrix, self._rigid = matrix, rigid
        self.detail = detail if detail is not None else self.detail
        try:
            yield
        finally:
            self._matrix, self._rigid, self.detail = saved

    def count(self, n, least):
        """`n` sides or bands at this level of detail; parts that start under `least` stay as they are."""
        return n if n <= least else max(least, round(n * self.detail))

    def _add(self, rings, weights, swatches, cap_start, cap_end, material=0):
        """Join rings of points (a one-point ring is a tip). `swatches[i]` colours the band after ring i."""
        starts = []
        for ring, weight in zip(rings, weights):
            starts.append(len(self.verts))
            if self._matrix is None:
                self.verts += [tuple(Vector(p) * self.scale + self.origin) for p in ring]
            else:
                self.verts += [tuple((self._matrix @ Vector(p)) * self.scale + self.origin) for p in ring]
                weight = self._rigid(weight) if self._rigid else weight
            self.weights += [weight] * len(ring)

        def face(indices, swatch):
            self.faces.append(indices)
            self.swatches.append(swatch)
            self.materials.append(material)

        for i in range(len(rings) - 1):
            a, b, na, nb = starts[i], starts[i + 1], len(rings[i]), len(rings[i + 1])
            n = max(na, nb)
            for k in range(n):
                j = (k + 1) % n
                if na == 1:
                    face((a, b + j, b + k), swatches[i])
                elif nb == 1:
                    face((a + k, a + j, b), swatches[i])
                else:
                    face((a + k, a + j, b + j, b + k), swatches[i])
        if cap_start:
            face(tuple(reversed(range(starts[0], starts[0] + len(rings[0])))), swatches[0])
        if cap_end:
            face(tuple(range(starts[-1], starts[-1] + len(rings[-1]))), swatches[-1])

    def tube(self, rings, sides, caps=(True, True), material=0, upright=False):
        """`rings`: (centre, radius x, radius y, bone weights, swatch of the band that follows).

        Rings lie across the line from the first centre to the last, or flat if `upright`.
        """
        sides = self.count(sides, 5)
        centres = [Vector(r[0]) for r in rings]
        axis = Vector((0, 0, 1)) if upright else (centres[-1] - centres[0]).normalized()
        turn = Vector((0, 0, 1)).rotation_difference(axis)
        points = []
        for (_, rx, ry, _, _), c in zip(rings, centres):
            points.append(
                [
                    c + turn @ Vector((math.cos(a) * rx, math.sin(a) * ry, 0))
                    for a in (2 * math.pi * k / sides for k in range(sides))
                ]
            )
        self._add(
            points,
            [r[3] for r in rings],
            [SWATCH[r[4]] for r in rings],
            *caps,
            material,
        )

    def ellipsoid(self, centre, radii, weights, swatch, sides=10, bands=6, turn=None, material=0):
        sides, bands = self.count(sides, 5), self.count(bands, 4)
        turn = turn or Quaternion()
        centre = Vector(centre)
        rings = []
        for i in range(bands + 1):
            polar = math.pi * (1 - i / bands)  # bottom to top, so faces point out
            count = 1 if i in (0, bands) else sides
            rings.append(
                [
                    centre
                    + turn
                    @ Vector(
                        (
                            math.sin(polar) * math.cos(a) * radii[0],
                            math.sin(polar) * math.sin(a) * radii[1],
                            math.cos(polar) * radii[2],
                        )
                    )
                    for a in (2 * math.pi * k / sides for k in range(count))
                ]
            )
        self._add(rings, [weights] * len(rings), [SWATCH[swatch]] * len(rings), False, False, material)

    def surface(self, rings, weights, swatch):
        """Free-form rings, first to last going down (as a hair cap does)."""
        self._add(list(reversed(rings)), [weights] * len(rings), [SWATCH[swatch]] * len(rings), False, False)

    def build(self, name, materials):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        for material in materials:
            mesh.materials.append(material)
        uv = mesh.uv_layers.new(name="UVMap")
        for polygon, swatch, material in zip(mesh.polygons, self.swatches, self.materials):
            polygon.use_smooth = True
            polygon.material_index = material
            u = (swatch % GRID + 0.5) / GRID
            v = 1 - (swatch // GRID + 0.5) / GRID
            for loop in polygon.loop_indices:
                uv.data[loop].uv = (u, v)
        mesh.validate()
        self._bake_shade(mesh)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bones = sorted({b for w in self.weights for b in w})
        groups = {b: obj.vertex_groups.new(name=b) for b in bones}
        for i, weight in enumerate(self.weights):
            total = sum(weight.values())
            for bone, w in weight.items():
                if w > 0:
                    groups[bone].add([i], w / total, "REPLACE")
        return obj

    def _bake_shade(self, mesh):
        """Darken each vertex by how much nearby geometry surrounds it."""
        tree = BVHTree.FromPolygons(self.verts, self.faces)
        layer = mesh.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        reach = AO_REACH * self.scale
        golden = math.pi * (3 - math.sqrt(5))
        for i, vertex in enumerate(mesh.vertices):
            normal = vertex.normal
            turn = Vector((0, 0, 1)).rotation_difference(normal)
            origin = vertex.co + normal * 0.002
            blocked = 0.0
            for k in range(AO_RAYS):
                r = math.sqrt((k + 0.5) / AO_RAYS)
                ray = Vector((r * math.cos(k * golden), r * math.sin(k * golden), math.sqrt(1 - r * r)))
                hit = tree.ray_cast(origin, turn @ ray, reach)
                if hit[0] is not None:
                    blocked += 1 - 0.5 * hit[3] / reach
            s = 1 - (1 - AO_DARKEST) * blocked / AO_RAYS
            layer.data[i].color = (s, s, s, 1)
        mesh.color_attributes.active_color = layer


def export_glb(path, animated):
    path.parent.mkdir(parents=True, exist_ok=True)
    options = dict(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_vertex_color="MATERIAL",
        export_animations=animated,
    )
    if animated:
        options.update(
            export_animation_mode="NLA_TRACKS",
            export_force_sampling=True,
            export_optimize_animation_size=True,
            export_optimize_animation_keep_anim_armature=True,
            export_rest_position_armature=True,
        )
    bpy.ops.export_scene.gltf(**options)


# --- Checks on the exported file ---


def _read_glb(path):
    data = path.read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20 : 20 + length]), data[28 + length :]


def read_accessor(gltf, blob, index):
    """The rows of a float accessor."""
    accessor = gltf["accessors"][index]
    view = gltf["bufferViews"][accessor["bufferView"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride", width * 4)
    return [struct.unpack_from(f"<{width}f", blob, start + i * stride) for i in range(accessor["count"])]


def _triangles(gltf, blob):
    """Every triangle of every mesh as three (x, y, z) points, in glTF axes."""
    result = []
    for mesh in gltf["meshes"]:
        for primitive in mesh["primitives"]:
            points = read_accessor(gltf, blob, primitive["attributes"]["POSITION"])
            accessor = gltf["accessors"][primitive["indices"]]
            view = gltf["bufferViews"][accessor["bufferView"]]
            kind, size = {5123: ("H", 2), 5125: ("I", 4)}[accessor["componentType"]]
            start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
            ids = struct.unpack_from(f"<{accessor['count']}{kind}", blob, start)
            result += [(points[ids[i]], points[ids[i + 1]], points[ids[i + 2]]) for i in range(0, len(ids), 3)]
    return result


def _normal_y(t):
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = t
    return (bz - az) * (cx - ax) - (bx - ax) * (cz - az)


def _triangle_in_box(tri, lo, hi):
    """Does the triangle touch the axis-aligned box? (separating axis test)"""
    c = [(lo[i] + hi[i]) / 2 for i in range(3)]
    e = [(hi[i] - lo[i]) / 2 for i in range(3)]
    v = [[tri[k][i] - c[i] for i in range(3)] for k in range(3)]
    for i in range(3):
        if min(p[i] for p in v) > e[i] or max(p[i] for p in v) < -e[i]:
            return False
    edges = [[v[(k + 1) % 3][i] - v[k][i] for i in range(3)] for k in range(3)]
    for f in edges:
        for axis in ((0, -f[2], f[1]), (f[2], 0, -f[0]), (-f[1], f[0], 0)):
            p = [sum(axis[i] * q[i] for i in range(3)) for q in v]
            r = sum(e[i] * abs(axis[i]) for i in range(3))
            if min(p) > r or max(p) < -r:
                return False
    n = (
        edges[0][1] * edges[1][2] - edges[0][2] * edges[1][1],
        edges[0][2] * edges[1][0] - edges[0][0] * edges[1][2],
        edges[0][0] * edges[1][1] - edges[0][1] * edges[1][0],
    )
    return abs(sum(n[i] * v[0][i] for i in range(3))) <= sum(e[i] * abs(n[i]) for i in range(3))


def check_glb(
    path,
    max_tris,
    materials,
    bones=(),
    clips=(),
    loops=(),
    height=None,
    skeletons=("",),
    heights=None,
    max_width=None,
    centred=None,
    extra_bones=(),
    max_part_tris=None,
    max_seconds=None,
    instanced=False,
    inside=None,
    exactly=None,
    one_mesh=False,
    notes=(),
    max_texture=None,
    keep_clear=(),
    flat_top=None,
):
    """Compare the exported file with the asset contract, write stats.md, and stop on a mismatch.

    One person per file by default. A file with several people passes `skeletons` (the bone-name prefix of each,
    "" for the first), `heights` ({mesh name: height}), `max_width` and `centred` (how far the middle may be off the origin).
    `extra_bones` are bones outside those skeletons, `max_part_tris` caps each mesh, `max_seconds` caps clips ({name: seconds}).

    Static models (no rig, no clips) also pass `inside` ({"x": (low, high), ...}, in glTF axes, the whole model stays within),
    `exactly` (the model spans exactly that, e.g. a street piece), `one_mesh` and `instanced` (one mesh, one material, no rig);
    `keep_clear` ({"x": (a, b), "y": (a, b), "z": (a, b)} boxes in glTF axes): no triangle may touch the box (a gate's opening).
    `flat_top` (dict y=, width=): the flat upward surface at that exact height (a censer's sand) must be at least `width` across,
    centred on the origin, with nothing higher inside it.
    `notes` are lines for stats.md (facing, origin). `max_texture` (px) is for a file with its own texture (the lantern):
    exactly one embedded PNG, no larger than that.
    """
    gltf, blob = _read_glb(path)
    problems = []

    def expect(what, got, wanted):
        if got != wanted:
            problems.append(f"{what}: got {got}, expected {wanted}")

    primitives = [p for m in gltf["meshes"] for p in m["primitives"]]
    tris = sum(gltf["accessors"][p["indices"]]["count"] for p in primitives) // 3
    if tris > max_tris:
        problems.append(f"{tris} triangles, budget {max_tris}")
    expect("materials", sorted(m["name"] for m in gltf["materials"]), sorted(materials))

    nodes = gltf["nodes"]
    joints = [nodes[j]["name"] for s in gltf.get("skins", []) for j in s["joints"]]
    expect("bones", sorted(joints), sorted([prefix + b for prefix in skeletons for b in bones] + list(extra_bones)))

    def base_name(bone):
        for prefix in skeletons:
            if prefix and bone.startswith(prefix):
                return bone[len(prefix) :]
        return bone

    bounds = [gltf["accessors"][p["attributes"]["POSITION"]] for p in primitives]
    low = [min(b["min"][i] for b in bounds) for i in range(3)]
    high = [max(b["max"][i] for b in bounds) for i in range(3)]
    if height is not None:
        if abs(high[1] - height) > 0.05:
            problems.append(f"height {high[1]:.3f} m, expected {height} ± 0.05")
        if abs(low[1]) > 0.005:
            problems.append(f"lowest point at {low[1]:.3f} m, expected the ground")
    parts = []
    for mesh in gltf["meshes"]:
        boxes = [gltf["accessors"][p["attributes"]["POSITION"]] for p in mesh["primitives"]]
        top, bottom = max(b["max"][1] for b in boxes), min(b["min"][1] for b in boxes)
        part_tris = sum(gltf["accessors"][p["indices"]]["count"] for p in mesh["primitives"]) // 3
        parts.append(f"{mesh['name']} {part_tris} triangles, {top:.2f} m high")
        if max_part_tris is not None and part_tris > max_part_tris:
            problems.append(f"{mesh['name']}: {part_tris} triangles, budget {max_part_tris} per mesh")
        wanted = (heights or {}).get(mesh["name"])
        if wanted is not None and abs(top - wanted) > 0.05:
            problems.append(f"{mesh['name']} height {top:.3f} m, expected {wanted} ± 0.05")
        if wanted is not None and abs(bottom) > 0.005:
            problems.append(f"{mesh['name']} lowest point at {bottom:.3f} m, expected the ground")
    for name in heights or {}:
        if name not in [m["name"] for m in gltf["meshes"]]:
            problems.append(f"no mesh named {name}")
    if max_width is not None and high[0] - low[0] > max_width:
        problems.append(f"width {high[0] - low[0]:.3f} m, at most {max_width}")
    if centred is not None and abs((high[0] + low[0]) / 2) > centred:
        problems.append(f"the middle is {(high[0] + low[0]) / 2:.3f} m off the origin, at most {centred}")
    for axis, (lowest, highest) in (inside or {}).items():
        i = "xyz".index(axis)
        if low[i] < lowest - 1e-4 or high[i] > highest + 1e-4:
            problems.append(f"{axis} runs from {low[i]:.3f} to {high[i]:.3f} m, must stay within {lowest} to {highest}")
    for axis, (lowest, highest) in (exactly or {}).items():
        i = "xyz".index(axis)
        if abs(low[i] - lowest) > 1e-3 or abs(high[i] - highest) > 1e-3:
            problems.append(f"{axis} runs from {low[i]:.3f} to {high[i]:.3f} m, expected exactly {lowest} to {highest}")
    if (one_mesh or instanced) and len(gltf["meshes"]) != 1:
        problems.append(f"{len(gltf['meshes'])} meshes, expected exactly one")
    if instanced and (gltf.get("skins") or gltf.get("animations")):
        problems.append("an instanced model has no rig and no clips")
    if max_texture is not None:
        images = gltf.get("images", [])
        if len(images) != 1:
            problems.append(f"{len(images)} textures, expected exactly one")
        for image in images:
            view = gltf["bufferViews"][image["bufferView"]]
            start = view.get("byteOffset", 0)
            png = blob[start : start + view["byteLength"]]
            width, height = struct.unpack_from(">II", png, 16)
            if png[:8] != b"\x89PNG\r\n\x1a\n" or width > max_texture or height > max_texture:
                problems.append(f"texture is {width} x {height} px, at most {max_texture} x {max_texture} as a PNG")
    if keep_clear or flat_top:
        triangles = _triangles(gltf, blob)
        for box in keep_clear:
            lo = [box[a][0] for a in "xyz"]
            hi = [box[a][1] for a in "xyz"]
            hits = [t for t in triangles if _triangle_in_box(t, lo, hi)]
            if hits:
                problems.append(f"{len(hits)} triangles reach into the space that must stay clear {box}, e.g. {hits[0]}")
            else:
                notes = (*notes, f"Clear space {box}: no triangle reaches into it (checked on the exported file)")
        if flat_top:
            y0 = flat_top["y"]
            flat = [t for t in triangles if all(abs(p[1] - y0) < 1e-6 for p in t) and _normal_y(t) > 0]
            if not flat:
                problems.append(f"no upward flat surface at y = {y0}")
            else:
                xs_ = [p[0] for t in flat for p in t]
                zs_ = [p[2] for t in flat for p in t]
                across = min(max(xs_) - min(xs_), max(zs_) - min(zs_))
                middle = ((max(xs_) + min(xs_)) / 2, (max(zs_) + min(zs_)) / 2)
                if across < flat_top["width"] - 1e-6:
                    problems.append(f"the flat surface at y = {y0} is {across:.3f} m across, at least {flat_top['width']}")
                if abs(middle[0]) > 1e-3 or abs(middle[1]) > 1e-3:
                    problems.append(f"the flat surface is centred at {middle}, expected the origin")
                radius = flat_top["width"] / 2
                over = [p for t in triangles for p in t if p[1] > y0 + 1e-5 and math.hypot(p[0], p[2]) < radius - 1e-4]
                if over:
                    problems.append(f"{len(over)} points rise above y = {y0} inside the {flat_top['width']} m circle, e.g. {over[0]}")
                notes = (*notes, f"Flat top at y = {y0:.3f} m (largest flat upward face, exactly {y0}): {across:.2f} m across, nothing higher inside a {flat_top['width']} m circle")
    for node in nodes:
        if "mesh" in node and any(k in node for k in ("translation", "rotation", "scale")):
            problems.append(f"{node['name']} has a transform that is not applied")

    animations = gltf.get("animations", [])
    expect("clips", sorted(a["name"] for a in animations), sorted(clips))
    clip_lines = []
    for animation in animations:
        length = 0
        for channel in animation["channels"]:
            sampler = animation["samplers"][channel["sampler"]]
            length = max(length, gltf["accessors"][sampler["input"]]["max"][0])
            bone, kind = base_name(nodes[channel["target"]["node"]]["name"]), channel["target"]["path"]
            rows = read_accessor(gltf, blob, sampler["output"])
            moves = any(abs(a - b) > 1e-4 for row in rows for a, b in zip(row, rows[0]))
            if moves and (kind == "scale" or bone == "root" or (kind == "translation" and bone != "hips")):
                problems.append(f"{animation['name']}: {bone} has {kind} keys")
            if animation["name"] in loops:
                gap = max(abs(a - b) for a, b in zip(rows[0], rows[-1]))
                if gap > 1e-3:
                    problems.append(f"{animation['name']}: {bone} {kind} does not loop ({gap:.4f})")
        limit = (max_seconds or {}).get(animation["name"])
        if limit is not None and length > limit + 1e-6:
            problems.append(f"{animation['name']}: {length:.3f} s, at most {limit}")
        clip_lines.append(f"`{animation['name']}` {length:.2f} s" + (" (loop)" if animation["name"] in loops else ""))

    folder = OUT / path.stem
    folder.mkdir(parents=True, exist_ok=True)
    size = [high[i] - low[i] for i in range(3)]
    (folder / "stats.md").write_text(
        f"# {path.name}\n\n"
        f"- Triangles: {tris} (budget {max_tris})\n"
        f"- Bones: {len(joints)}\n"
        f"- Clips: {', '.join(clip_lines) or 'none'}\n"
        f"- Materials: {', '.join(materials)}\n"
        f"- Size (x, y, z): {size[0]:.2f} x {size[1]:.2f} x {size[2]:.2f} m\n"
        f"- File size: {path.stat().st_size / 1024:.0f} kB, uncompressed\n"
        + ("".join(f"- Part: {line}\n" for line in parts) if heights else "")
        + f"- instanced: {'yes' if instanced else 'no'}\n"
        + "".join(f"- {line}\n" for line in notes)
    )
    if problems:
        raise SystemExit(f"{path.name} breaks the contract:\n  " + "\n  ".join(problems))
    print(f"{path.name}: {tris} triangles, {len(joints)} bones, {len(animations)} clips, OK")


# --- Pictures ---


def setup_pictures(size=(480, 560)):
    scene = bpy.context.scene
    # no date, time or other render metadata in the PNG, so a rebuilt model gives the same picture
    scene.render.use_stamp = False
    for flag in (
        "date time render_time frame frame_range memory hostname camera lens scene marker filename sequencer_strip note"
    ).split():
        setattr(scene.render, f"use_stamp_{flag}", False)
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("pictures")
    world.use_nodes = True
    background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs[0].default_value = (0.28, 0.3, 0.38, 1)
    background.inputs[1].default_value = 1.0
    scene.world = world
    for name, energy, angle in (("key", 2.6, (50, 0, -35)), ("back", 1.6, (50, 0, 150))):
        light = bpy.data.lights.new(name, "SUN")
        light.energy = energy
        light.angle = 0.2
        obj = bpy.data.objects.new(name, light)
        obj.rotation_euler = [math.radians(a) for a in angle]
        scene.collection.objects.link(obj)
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.type = "ORTHO"
    scene.collection.objects.link(camera)
    scene.camera = camera


def take_picture(path, direction, centre, width):
    """`direction` points from the model to the camera."""
    scene = bpy.context.scene
    direction = Vector(direction).normalized()
    scene.camera.location = Vector(centre) + direction * 5
    scene.camera.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    scene.camera.data.ortho_scale = width
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


VIEWS = {"front": (0, -1, 0.05), "side": (1, 0, 0.05), "back": (0, 1, 0.05)}
