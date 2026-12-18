"""Pictures of the street kit together (no model is written): a 20 m piece with four shophouses on each side, lanterns,
a baozi stall and a firecracker rig, from the game's chase camera, and two pieces end to end to check the seam.

It imports the exported .glb files (run the other build_*.py first), so the pictures show what the game will load.
Writes tools/blender/out/street_kit/street_scene.png, street_seam.png and street_seam_top.png.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from common import OUT, out_dir, reset_scene, setup_pictures  # noqa: E402
from street_kit import to_blender  # noqa: E402

PIECE = 20.0
WALK_EDGE = 3.4
HOUSE_WIDTH = 5.0
PLAYER_Z = 2.0

# which house goes where, per piece: (+X side, which faces -X as built; -X side, turned 180 degrees)
LAYOUT = [
    ("bdca", "acbd"),
    ("cabd", "dbac"),
]


def load(path):
    """The mesh of a .glb as a Blender mesh with the file's axes turned into Blender's (as the importer does)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    assert len(meshes) == 1, f"{path.name}: expected one mesh, got {len(meshes)}"
    data = meshes[0].data.copy()
    data.transform(meshes[0].matrix_world)
    for o in new:
        bpy.data.objects.remove(o)
    return data


def place(name, source, at, turn=False, material=None):
    """An instance of `source` at game position `at`; turn = 180 degrees about the vertical axis, for the far side of the street
    (not a mirror: a mirror would write the signboards backwards)."""
    data = source.copy()
    if turn:
        data.transform(Matrix.Rotation(math.pi, 4, Vector((0, 0, 1))))
    data.transform(Matrix.Translation(Vector(to_blender(at))))
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    return obj


def glowing(material):
    """A copy of the palette material that also glows, for the lanterns in the pictures (the game does this in code)."""
    glow = material.copy()
    glow.name = "palette_glow"
    bsdf = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    source = bsdf.inputs["Base Color"].links[0].from_socket
    glow.node_tree.links.new(source, bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 2.5
    return glow


def build_street(assets, pieces, noodle=False):
    """Builds `pieces` 20 m pieces end to end. Returns the objects of the first piece and the rest, in two lists."""
    first, rest = [], []
    models = {name: load(assets / "env" / f"shophouse_{name}.glb") for name in "abcd"}
    chunk = load(assets / "env" / "street_chunk.glb")
    lantern = load(assets / "props" / "lantern_red.glb")
    baozi = load(assets / "props" / "stall_baozi.glb")
    noodle_stall = load(assets / "props" / "stall_noodle.glb")
    rig = load(assets / "props" / "firecracker_rig.glb")
    glow = glowing(lantern.materials[0])
    for p in range(pieces):
        z0 = p * PIECE
        group = first if p == 0 else rest
        group.append(place(f"street_{p}", chunk, (0, 0, z0)))
        for k in range(4):
            zc = z0 + HOUSE_WIDTH * (k + 0.5)
            right, left = LAYOUT[p % len(LAYOUT)]
            group.append(place(f"house_r{p}_{k}", models[right[k]], (WALK_EDGE, 0, zc)))
            group.append(place(f"house_l{p}_{k}", models[left[k]], (-WALK_EDGE, 0, zc), turn=True))
            # a lantern from the hook at the -Z end of each house, on both sides
            for side in (1, -1):  # the turned houses have their hook at the +Z end
                group.append(place(f"lantern_{p}_{k}_{side}", lantern, (side * (WALK_EDGE - 1.1), 2.36, zc - side * 2.46), material=glow))
    first.append(place("stall", baozi, (1.4, 0, 9.0)))
    first.append(place("rig", rig, (0.0, 0, 6.5)))
    if noodle:
        first.append(place("noodle", noodle_stall, (-1.4, 0, 12.5)))
        rest.append(place("rig2", rig, (1.4, 0, 26.0)))
        rest.append(place("stall2", baozi, (-1.4, 0, 31.0)))
        rest.append(place("rig3", rig, (0.0, 0, 36.0)))
    return first, rest


def add_player(assets):
    """The real player model, at z = 2 in the middle lane, so the lead can judge the scale."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(assets / "characters" / "player.glb"))
    roots = [o for o in bpy.data.objects if o not in before and o.parent is None]
    for o in roots:
        o.location = Vector(to_blender((0.0, 0.0, PLAYER_Z)))


def look(camera, eye, target):
    camera.location = Vector(to_blender(eye))
    direction = Vector(to_blender(target)) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def render(path, eye, target, size=(1280, 720), fov=60.0, ortho=None):
    scene = bpy.context.scene
    camera = scene.camera
    scene.render.resolution_x, scene.render.resolution_y = size
    if ortho:
        camera.data.type = "ORTHO"
        camera.data.ortho_scale = ortho
    else:
        camera.data.type = "PERSP"
        camera.data.sensor_fit = "VERTICAL"
        camera.data.angle = math.radians(fov)
    camera.data.clip_start, camera.data.clip_end = 0.1, 300
    look(camera, eye, target)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    setup_pictures()
    folder = OUT / "street_kit"
    folder.mkdir(parents=True, exist_ok=True)
    first, rest = build_street(assets, 2, noodle=True)
    # the game's chase camera: 2.4 m up, 4 m behind a point at z = 2, looking 6 m ahead of it at 0.8 m height, 60 degrees
    # vertical view; only the first piece is wanted in that picture
    for obj in rest:
        obj.hide_render = True
    add_player(assets)
    render(folder / "street_scene.png", (0, 2.4, PLAYER_Z - 4), (0, 0.8, PLAYER_Z + 6))
    for obj in rest:
        obj.hide_render = False
    render(folder / "street_seam.png", (0.5, 6.5, 8.0), (0, 0.0, 22.0))
    render(folder / "street_seam_top.png", (0, 30, 19.9), (0, 0, 20.0), size=(900, 700), ortho=17.0)
