"""Pictures of the temple end of the route (no model is written): the gate, hall and censer from the game's cameras.

It imports the exported .glb files (run the other build_*.py first), so the pictures show what the game will load.
Writes tools/blender/out/temple/ending_view.png, approach_view.png, gate_walk.png and temple_overview.png.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from build_street_scene import HOUSE_WIDTH, LAYOUT, PIECE, WALK_EDGE, glowing, load, place, render  # noqa: E402
from common import OUT, out_dir, reset_scene, setup_pictures  # noqa: E402
from street_kit import to_blender  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from temple import CENSER_RIM_IN, CENSER_Z, SAND_Y  # noqa: E402


def load_meshes(path):
    """Every mesh of a .glb as {object name: Blender mesh with the file's axes turned into Blender's}."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = {}
    for o in new:
        if o.type == "MESH":
            data = o.data.copy()
            data.transform(o.matrix_world)
            meshes[o.name.split(".")[0]] = data
    for o in new:
        bpy.data.objects.remove(o)
    return meshes


def add_temple(assets):
    meshes = load_meshes(assets / "env" / "temple_gate.glb")
    place("temple_gate", meshes["temple_gate"], (0, 0, 0))
    place("lanterns", meshes["lanterns"], (0, 0, 0), material=glowing(meshes["lanterns"].materials[0]))
    censer = load(assets / "env" / "censer.glb")
    place("censer", censer, (0, 0, CENSER_Z))


def add_street_piece(assets):
    """One 20 m street piece ending at z = 0 (it runs from z = -20), with its shophouses and lanterns."""
    houses = {name: load(assets / "env" / f"shophouse_{name}.glb") for name in "abcd"}
    chunk = load(assets / "env" / "street_chunk.glb")
    lantern = load(assets / "props" / "lantern_red.glb")
    glow = glowing(lantern.materials[0])
    z0 = -PIECE
    place("street", chunk, (0, 0, z0))
    right, left = LAYOUT[0]
    for k in range(4):
        zc = z0 + HOUSE_WIDTH * (k + 0.5)
        place(f"house_r{k}", houses[right[k]], (WALK_EDGE, 0, zc))
        place(f"house_l{k}", houses[left[k]], (-WALK_EDGE, 0, zc), turn=True)
        for side in (1, -1):
            place(f"lantern_{k}_{side}", lantern, (side * (WALK_EDGE - 1.1), 2.36, zc - side * 2.46), material=glow)


def add_player(assets):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(assets / "characters" / "player.glb"))
    return [o for o in bpy.data.objects if o not in before and o.parent is None]


def sand_visibility(objects):
    """How much of the sand the ending camera can see: rays from the camera to a grid of points on the sand."""
    trees = []
    for o in objects:
        verts = [o.matrix_world @ v.co for v in o.data.vertices]
        trees.append(BVHTree.FromPolygons([tuple(v) for v in verts], [tuple(p.vertices) for p in o.data.polygons]))
    eye = Vector(to_blender((3.2, 2.3, 6.2)))
    seen = total = 0
    for i in range(0, 11):
        for j in range(0, 24):
            r = CENSER_RIM_IN * 0.96 * i / 10
            a = 2 * math.pi * j / 24
            if i == 0 and j > 0:
                continue
            point = Vector(to_blender((r * math.cos(a), SAND_Y, CENSER_Z + r * math.sin(a))))
            ray = point - eye
            length = ray.length
            total += 1
            if all(t.ray_cast(eye, ray.normalized(), length - 0.01)[0] is None for t in trees):
                seen += 1
    return seen, total


def put(roots, z):
    for o in roots:
        o.location = Vector(to_blender((0.0, 0.0, z)))
        o.hide_render = z is None


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    setup_pictures()
    folder = OUT / "temple"
    folder.mkdir(parents=True, exist_ok=True)
    add_temple(assets)
    street = set(bpy.data.objects)
    add_street_piece(assets)
    street = [o for o in bpy.data.objects if o not in street]
    player = add_player(assets)

    solid = [o for o in bpy.data.objects if o.name in ("temple_gate", "censer")]
    seen, total = sand_visibility(solid)
    (folder / "ending_check.md").write_text(
        "# Ending camera (x 3.2, y 2.3, z 6.2): is the sand visible?\n\n"
        f"Rays from the camera to {total} points on the sand (inside 96% of the rim's inner radius): {seen} reach the sand without touching the temple or the censer ({100 * seen / total:.0f}%).\n"
    )
    print(f"sand visible from the ending camera: {seen}/{total}")

    # the ending camera: 3.2 m to the side, 2.3 m high, 2.8 m in front of the censer, looking at the sand
    for o in street:
        o.hide_render = True
    for o in player:
        o.hide_render = True
    render(folder / "ending_view.png", (3.2, 2.3, 6.2), (0.0, 1.1, 8.3))

    # the chase camera on the street: 4 m behind the runner (z = 0), 2.4 m up, looking at (0, 0.8, 2)
    for o in street:
        o.hide_render = False
    for o in player:
        o.hide_render = False
    put(player, 0.0)
    render(folder / "approach_view.png", (0, 2.4, -4), (0, 0.8, 2))

    # walking through the gate: the runner is 4 m ahead of the camera
    for o in street:
        o.hide_render = True
    put(player, 5.0)
    render(folder / "gate_walk.png", (0, 2.4, 1), (0, 0.8, 9))

    # a look from above and behind the street to judge the whole layout
    for o in street:
        o.hide_render = False
    put(player, 0.0)
    render(folder / "temple_overview.png", (9.0, 11.0, -9.0), (0, 1.5, 9.0), size=(1280, 720), fov=50)

    # a close look at the left stone lion, from in front and a little to the side
    for o in street + player:
        o.hide_render = True
    render(folder / "lion_closeup.png", (-3.05, 0.95, 0.4), (-3.05, 0.95, 2.45), size=(960, 960), fov=45)
