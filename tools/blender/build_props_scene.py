"""Pictures of the extra props in the street (no model is written): the street dressing (red lanterns, 元宝 clusters, a kopitiam
corner).

It imports the exported .glb files (run the other build_*.py first), so the pictures show what the game will load.
Writes tools/blender/out/props_scene/street_dressing.png, street_dressing_close.png, yuanbao_close.png and checks.md.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

from build_street_scene import HOUSE_WIDTH, LAYOUT, PIECE, WALK_EDGE, glowing, load, place, render  # noqa: E402
from common import OUT, out_dir, reset_scene, setup_pictures  # noqa: E402
from street_kit import to_blender  # noqa: E402

HOOK_Y = 2.36  # where the lantern's origin (the top of its cord) hangs, under the hook arm (see shophouse.py)
KOPI_X, KOPI_Z = -2.7, 10.0  # the kopitiam corner on the left walkway (the houses there are turned 180 degrees)


def street_piece(models, z0, index, extras, empty=()):
    """One 20 m piece from z0 with its shophouses, and a red lantern on every hook (the cells in `empty` get no house).
    A (piece, cell, side) in `extras` gets a 元宝 cluster instead of the red lantern. Returns the objects."""
    made = [place(f"street_{index}", models["chunk"], (0, 0, z0))]
    right, left = LAYOUT[index % len(LAYOUT)]
    for k in range(4):
        zc = z0 + HOUSE_WIDTH * (k + 0.5)
        if k in empty:
            continue
        made.append(place(f"house_r{index}_{k}", models[right[k]], (WALK_EDGE, 0, zc)))
        made.append(place(f"house_l{index}_{k}", models[left[k]], (-WALK_EDGE, 0, zc), turn=True))
        for side in (1, -1):  # the hook is at the -Z end of a house, at the +Z end of a turned one
            hook = (side * (WALK_EDGE - 1.1), HOOK_Y, zc - side * 2.46)
            if (index, k, side) in extras:
                made.append(place(f"yuanbao_{index}_{k}_{side}", models["yuanbao"], hook, material=models["yuanbao_glow"]))
            else:
                made.append(place(f"lantern_{index}_{k}_{side}", models["lantern"], hook, material=models["glow"]))
    return made


def load_models(assets):
    models = {name: load(assets / "env" / f"shophouse_{name}.glb") for name in "abcd"}
    models["chunk"] = load(assets / "env" / "street_chunk.glb")
    models["lantern"] = load(assets / "props" / "lantern_red.glb")
    models["yuanbao"] = load(assets / "props" / "lantern_yuanbao.glb")
    models["stool"] = load(assets / "props" / "stool.glb")
    models["table"] = load(assets / "props" / "table_round.glb")
    models["glow"] = glowing(models["lantern"].materials[0])  # the lantern has its own material (texture); the others use the palette
    models["yuanbao_glow"] = glowing(models["yuanbao"].materials[0])
    return models


def place_turned(name, source, at, degrees):
    """An instance of `source` at game position `at`, turned `degrees` about its own vertical axis."""
    data = source.copy()
    data.transform(Matrix.Rotation(math.radians(degrees), 4, Vector((0, 0, 1))))
    data.transform(Matrix.Translation(Vector(to_blender(at))))
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def kopitiam_corner(models, x, z):
    """One table with two stools, one each side of it along the street, 0.5 m from its centre and turned a little differently."""
    made = [place("table", models["table"], (x, 0, z))]
    for k, (angle, turn) in enumerate(((90, 20), (270, -15))):
        a = math.radians(angle)
        made.append(place_turned(f"stool_{k}", models["stool"], (x + 0.5 * math.cos(a), 0, z + 0.5 * math.sin(a)), turn))
    return made


def tree(obj):
    verts = [tuple(obj.matrix_world @ v.co) for v in obj.data.vertices]
    return BVHTree.FromPolygons(verts, [tuple(p.vertices) for p in obj.data.polygons])


def touching(a, others):
    """The names of the objects in `others` whose triangles cross the triangles of `a`."""
    mine = tree(a)
    return [o.name for o in others if mine.overlap(tree(o))]


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    setup_pictures()
    folder = OUT / "props_scene"
    folder.mkdir(parents=True, exist_ok=True)
    models = load_models(assets)

    # 1. one street piece with the street dressing, from a raised three-quarter view
    piece = street_piece(models, 0.0, 0, extras={(0, 0, -1), (0, 1, 1), (0, 2, -1)})
    corner = kopitiam_corner(models, KOPI_X, KOPI_Z)
    render(folder / "street_dressing.png", (0.9, 3.9, 4.2), (-1.8, 0.5, 8.5), size=(1280, 720), fov=55)
    render(folder / "street_dressing_close.png", (0.8, 2.3, KOPI_Z - 3.6), (KOPI_X - 0.3, 0.4, KOPI_Z), size=(1280, 720), fov=50)
    render(folder / "yuanbao_close.png", (-0.6, 1.7, 1.4), (-2.3, 1.7, 5.0), size=(1280, 720), fov=45)
    clashes = {o.name: touching(o, [h for h in piece if h.name.startswith("house_l")]) for o in corner}
    for o in piece + corner:
        bpy.data.objects.remove(o)

    lines = [
        "# Checks on the scene pictures",
        "",
        "Kopitiam corner (table at x -2.7, z 10.0, two stools) against the shophouses on the -X side: "
        + ("; ".join(f"{k}: {', '.join(v)}" for k, v in clashes.items() if v) or "none"),
    ]
    (folder / "checks.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
