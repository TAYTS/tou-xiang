"""A round red lantern with gold caps, a short cord and a tassel, and a gold 福 painted on the front and back of the body.
One mesh, one material, no rig (instanced).

The material is `lantern` with its own texture, props/lantern_red.png (256 x 128 px, drawn here from strokes, so no font
and no outside image): the 16 palette swatches at the top left (same 4 x 4 layout, 16 px each), which colour every part as
before, and to their right a red square with the gold 福 on it. Only the body's faces that look toward -Z or +Z take
the square, projected flat along Z (the 福 is read the right way round from both sides); the body is red everywhere else,
exactly the colour of the swatch, so the painted character is the only thing that differs from the plain lantern.

Origin: the top of the cord, where the lantern hangs from. It hangs down the -Y axis of the game (y up in the .glb).
The glow is done in code. The 福 is the only character on it (text is otherwise allowed only on the shophouse signboards).
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

from common import GRID, PALETTE, SWATCH_PX, out_dir, reset_scene  # noqa: E402
from shophouse import draw_fu  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

SCALE = 1.6  # the lantern is the original shape made 60% bigger, so it reads from up the street
CORD = 0.06 * SCALE
CAP = 0.025 * SCALE
BODY_HEIGHT, BODY_RADIUS = 0.24 * SCALE, 0.135 * SCALE
TASSEL = 0.09 * SCALE

# --- the texture ---
TEX_W, TEX_H = 256, 128
SQUARE_X = 128  # the red square with the 福 spans x 128..256, y 0..128 (pixels from the top left)
SQUARE_SIZE = 128
SQUARE_METRES = 0.28 * SCALE  # what the square covers of the body, both ways, centred on the body's middle
GLYPH_W, GLYPH_H, STROKE = 0.10 * SCALE, 0.108 * SCALE, 0.0095 * SCALE  # metres, as seen from the front
SUPER = 4
GOLD, RED = "gold", "lantern_red"


def rgb(name):
    hex_color = dict(PALETTE)[name]
    return np.array([int(hex_color[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255


class Strokes:
    """Stands in for the signboard's Glyph: collects the strokes of draw_fu (unit square, v up)."""

    def __init__(self):
        self.lines = []

    def line(self, u0, v0, u1, v1, thickness=1.0):
        self.lines.append((u0, v0, u1, v1, thickness))

    def box(self, u0, v0, u1, v1, thickness=1.0):
        for a, b in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
            self.line(*a, *b, thickness=thickness)


def paint_texture():
    """The texture as float rgb rows, top row first."""
    image = np.tile(rgb(RED), (TEX_H, TEX_W, 1))
    for i, (name, _) in enumerate(PALETTE):
        y, x = (i // GRID) * SWATCH_PX, (i % GRID) * SWATCH_PX
        image[y : y + SWATCH_PX, x : x + SWATCH_PX] = rgb(name)
    ys, xs = np.mgrid[0 : SQUARE_SIZE * SUPER, 0 : SQUARE_SIZE * SUPER]
    # metres to the right of / above the middle of the square
    wm = ((xs + 0.5) / (SQUARE_SIZE * SUPER) - 0.5) * SQUARE_METRES
    hm = (0.5 - (ys + 0.5) / (SQUARE_SIZE * SUPER)) * SQUARE_METRES
    covered = np.zeros(wm.shape, dtype=bool)
    glyph = Strokes()
    draw_fu(glyph)
    for u0, v0, u1, v1, thickness in glyph.lines:
        x0, y0, x1, y1 = (u0 - 0.5) * GLYPH_W, (v0 - 0.5) * GLYPH_H, (u1 - 0.5) * GLYPH_W, (v1 - 0.5) * GLYPH_H
        length = math.hypot(x1 - x0, y1 - y0)
        dx, dy = (x1 - x0) / length, (y1 - y0) / length
        along = (wm - x0) * dx + (hm - y0) * dy
        across = -(wm - x0) * dy + (hm - y0) * dx
        ext = STROKE * 0.35
        covered |= (np.abs(across) <= STROKE * thickness / 2) & (along >= -ext) & (along <= length + ext)
    coverage = covered.reshape(SQUARE_SIZE, SUPER, SQUARE_SIZE, SUPER).mean(axis=(1, 3))[..., None]
    image[:, SQUARE_X:] = rgb(RED) * (1 - coverage) + rgb(GOLD) * coverage
    return image


def write_texture(assets):
    """props/lantern_red.png, rebuilt byte for byte (no dates in it); returns the loaded Blender image."""
    pixels = paint_texture()[::-1]  # Blender counts rows from the bottom
    rgba = np.concatenate([pixels, np.ones((TEX_H, TEX_W, 1))], axis=2)
    image = bpy.data.images.new("lantern_red", TEX_W, TEX_H)
    image.pixels.foreach_set(rgba.astype(np.float32).ravel())
    path = assets / "props" / "lantern_red.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)
    image = bpy.data.images.load(str(path))
    image.name = "lantern_red"
    return image


def lantern_material(assets):
    """The one material, `lantern`: the texture times the baked shading, like the palette material."""
    image = write_texture(assets)
    material = bpy.data.materials.new("lantern")
    material.use_backface_culling = True
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.85
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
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


def set_uvs(obj, swatches, body_faces, body_mid):
    """Parts sit in their palette swatch; the body's faces that look along Z take the 福 square, projected flat."""
    mesh = obj.data
    uv = mesh.uv_layers["UVMap"]
    for polygon, swatch in zip(mesh.polygons, swatches):
        centre = ((swatch % GRID + 0.5) * SWATCH_PX / TEX_W, 1 - ((swatch // GRID + 0.5) * SWATCH_PX) / TEX_H)
        facing = polygon.normal.y  # Blender y is the game's -z: positive is the front (-Z), which the runner sees
        if polygon.index not in body_faces or abs(facing) < 0.3:
            for loop in polygon.loop_indices:
                uv.data[loop].uv = centre
            continue
        for loop in polygon.loop_indices:
            co = mesh.vertices[mesh.loops[loop].vertex_index].co  # Blender axes: x, -z, y
            across = -co.x if facing > 0 else co.x  # the viewer's right is -x at the front, +x at the back
            u = (SQUARE_X + (0.5 + across / SQUARE_METRES) * SQUARE_SIZE) / TEX_W
            v = 0.5 + (co.z - body_mid) / SQUARE_METRES  # the square's rows are full height: v from 0 to 1
            uv.data[loop].uv = (u, v)


def build_lantern(assets):
    material = lantern_material(assets)
    kit = Kit()
    top = -CORD  # top of the top cap
    kit.stack([((0, 0, 0), 0.008 * SCALE, "gold"), ((0, -CORD, 0), 0.008 * SCALE, "gold")][::-1], sides=5, caps=(False, False))
    body_top = top - CAP
    body_mid = body_top - BODY_HEIGHT / 2
    body_bottom = body_top - BODY_HEIGHT
    # caps: short gold drums that the body sinks into
    kit.stack([((0, top - CAP, 0), 0.055 * SCALE, "gold"), ((0, top, 0), 0.05 * SCALE, "gold")], sides=8)
    first = len(kit.faces)
    kit.ball((0, body_mid, 0), (BODY_RADIUS, BODY_HEIGHT / 2 + 0.003 * SCALE, BODY_RADIUS), "lantern_red", sides=10, bands=6)
    body_faces = set(range(first, len(kit.faces)))
    kit.stack([((0, body_bottom - CAP, 0), 0.05 * SCALE, "gold"), ((0, body_bottom, 0), 0.055 * SCALE, "gold")], sides=8)
    # tassel: a gold knot, a yellow skirt of strands hanging from it
    knot = body_bottom - CAP
    kit.ball((0, knot - 0.015 * SCALE, 0), (0.016 * SCALE,) * 3, "gold", sides=6, bands=4)
    kit.stack([((0, knot - TASSEL, 0), 0.032 * SCALE, "gold"), ((0, knot - 0.025 * SCALE, 0), 0.01 * SCALE, "gold")], sides=6)
    obj = kit.finish("lantern_red", material)
    set_uvs(obj, kit.swatches, body_faces, body_mid)


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    build_lantern(assets)
    size = (520, 520)
    deliver(
        assets / "props" / "lantern_red.glb",
        max_tris=300,
        size=size,
        views={
            "front.png": dict(direction=(0, 0.05, -1), centre=(0, -0.34, 0), width=0.95),
            "side.png": dict(direction=(1, 0.05, 0), centre=(0, -0.34, 0), width=0.95),
            "back.png": dict(direction=(0, 0.05, 1), centre=(0, -0.34, 0), width=0.95),
            "fu.png": dict(direction=(0, 0.0, -1), centre=(0, -0.32, 0), width=0.55),
        },
        inside={"x": (-0.3, 0.3), "y": (-0.75, 0.0), "z": (-0.3, 0.3)},
        instanced=True,
        materials=["lantern"],
        max_texture=256,
        notes=[
            "Origin: the top of the cord (it hangs from there); the lantern is 0.69 m tall, 0.43 m wide.",
            "Material `lantern` (not `palette`), texture props/lantern_red.png, 256 x 128 px, also embedded in the .glb: the 16 palette swatches at the top left and a red square with a gold 福 (from the shophouse_a strokes) on the right; the square is projected onto the body's -Z and +Z faces, nothing else is painted.",
            "Facing: round, no front.",
        ],
    )
