"""A string of firecrackers laid in a zigzag across one lane, with a short fuse. One mesh, no rig; sparks and the blast
are done in code. Origin on the ground at the centre; at most 1.35 m wide (X), 0.7 m deep (Z), 0.25 m high."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from common import OUT, setup_pictures  # noqa: E402
from street_kit import Kit, deliver, to_blender  # noqa: E402

RADIUS = 0.08
LENGTH = 0.28
TURN = math.radians(28)  # each shell's angle off the Z axis (across the lane)
PITCH = -0.188  # between shells of one column, along X (towards -X from the first): they lie side by side, almost touching
FIRST = 0.599
PAIRS = 6
# two columns of straight shells meeting in the middle of the lane, each shell turned 28 degrees off the stack and a half
# step along from its partner, like the bunch of firecrackers hung on a string, here laid flat on the ground


def cracker(kit, inner, side, colour):
    """A red cylinder with gold caps lying on the ground. `inner` is the (x, z) of the end at the middle of the lane;
    the shell runs from there outwards to `side` (+1: towards +Z, -1: towards -Z) and on towards -X."""
    r = RADIUS
    along = (-math.sin(TURN), side * math.cos(TURN))
    kit.tube(
        [
            (to_blender((inner[0] + along[0] * d * LENGTH, r * 1.04, inner[1] + along[1] * d * LENGTH)), r * w, r * w, {}, c)
            for d, w, c in ((0.0, 1.04, "gold"), (0.14, 1.0, colour), (0.86, 1.04, "gold"), (1.0, 1.04, "gold"))
        ],
        8,
    )


def build_rig(kit):
    for k in range(PAIRS):
        cracker(kit, (FIRST + k * PITCH, -0.062), -1, "lantern_red")
        cracker(kit, (FIRST + PITCH / 2 + k * PITCH, 0.062), 1, "lantern_red")
    # the short fuse: a dark twisted cord from between the first pair, rising over the +X end to a glowing-orange tip
    path = [(0.44, 0.14, 0.0), (0.52, 0.16, 0.0), (0.58, 0.18, 0.0), (0.63, 0.2, 0.0)]
    for a, b in zip(path, path[1:]):
        kit.cylinder(a, b, 0.016, 0.016, "hair_black", sides=4)
    kit.ball((0.63, 0.2, 0.0), (0.026, 0.026, 0.026), "amber_light", sides=6, bands=4)


def game_view(path, rig_file):
    """Two rigs on two lanes (x = 0 and 1.4), seen from the game's chase camera (0.7, 2.4, -6) looking at (0.7, 0.3, 0)."""
    reset_scene()
    setup_pictures((960, 540))
    scene = bpy.context.scene
    ground = bpy.data.materials.new("ground")
    ground.use_nodes = True
    node = next(n for n in ground.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Base Color"].default_value = (0.2, 0.22, 0.3, 1)
    bpy.ops.mesh.primitive_cube_add(size=1, location=to_blender((0.7, -0.01, 3)), scale=(6, 20, 0.02))
    bpy.context.object.data.materials.append(ground)
    for x in (0.0, 1.4):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(rig_file))
        for o in [o for o in bpy.data.objects if o not in before and o.parent is None]:
            o.location = Vector(to_blender((x, 0.0, 0.0)))
    camera = scene.camera
    camera.data.type = "PERSP"
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(60)
    camera.data.clip_start, camera.data.clip_end = 0.1, 100
    camera.location = Vector(to_blender((0.7, 2.4, -6.0)))
    camera.rotation_euler = (Vector(to_blender((0.7, 0.3, 0.0))) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    build_rig(kit)
    kit.finish("firecracker_rig", material)
    deliver(
        assets / "props" / "firecracker_rig.glb",
        max_tris=1500,
        size=(560, 400),
        views={
            "front.png": dict(direction=(0, 0.5, -1), centre=(0, 0.05, 0), width=1.5),
            "side.png": dict(direction=(1, 0.3, 0), centre=(0, 0.05, 0), width=1.0),
            "back.png": dict(direction=(0, 0.5, 1), centre=(0, 0.05, 0), width=1.5),
            "top.png": dict(direction=(0, 1, -0.001), centre=(0, 0, 0), width=1.5),
        },
        inside={"x": (-0.675, 0.675), "z": (-0.36, 0.36), "y": (0.0, 0.25)},
        one_mesh=True,
        notes=[
            "Lies across the lane on the ground: two columns of 6 big firecrackers (red cylinders with gold caps) and a short fuse at the +X end.",
            "Facing: none, lies flat; origin on the ground at the centre.",
        ],
    )
    game_view(OUT / "firecracker_rig" / "game_view.png", assets / "props" / "firecracker_rig.glb")
