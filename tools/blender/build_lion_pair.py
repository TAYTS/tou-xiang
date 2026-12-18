"""The lion dance pair: two southern lions side by side, two performers under each. Clips: idle, walk, step_L, step_R,
head_shake, mouth, blink. The game moves the pair sideways during a step; the clips stay in place."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from chibi import BONES, seconds  # noqa: E402
from common import OUT, VIEWS, check_glb, export_glb, out_dir, palette_material, reset_scene, setup_pictures, take_picture  # noqa: E402
from lion import (  # noqa: E402
    LANE,
    LIONS,
    Rig,
    TRIANGLES,
    HEAD_C,
    blink_params,
    build_armature,
    build_lion_mesh,
    head_shake_params,
    idle_params,
    mouth_params,
    step_params,
    walk_params,
)
from street import strip  # noqa: E402

NAME = "lion_pair"
CLIPS = {
    "idle": (seconds(2.4), idle_params, None),
    "walk": (seconds(1.2), walk_params, None),
    "step_L": (seconds(0.6), lambda t, i: step_params(1, t, i), None),
    "step_R": (seconds(0.6), lambda t, i: step_params(-1, t, i), None),
    "head_shake": (seconds(0.6), head_shake_params, None),
    "mouth": (seconds(0.6), mouth_params, {f"{x}_jaw" for x in LIONS}),
    "blink": (seconds(0.2), blink_params, {f"{x}_eyelids" for x in LIONS}),
}
LOOPS = ("idle", "walk")
COSTUME = [f"{x}_{part}" for x in LIONS for part in ("head", "jaw", "eyelids", "tail")]
PERFORMERS = [f"{x}_{kind}_" for x in LIONS for kind in ("front", "back")]


def chase_view(path, shift=0.0):
    """Seen from behind and above, like the game's chase camera, with the lanes marked on the ground."""
    scene = bpy.context.scene
    setup_pictures(size=(960, 560))
    ground = bpy.data.materials.new("ground")
    ground.diffuse_color = (0.18, 0.2, 0.28, 1)
    mark = {}
    for name, color in (("boundary", (1, 1, 1)), ("centre", (1.0, 0.7, 0.2))):
        mark[name] = bpy.data.materials.new(name)
        mark[name].use_nodes = True
        node = next(n for n in mark[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Base Color"].default_value = (*color, 1)
        node.inputs["Emission Color"].default_value = (*color, 1)
        node.inputs["Emission Strength"].default_value = 1.0

    def box(name, material, size, at):
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        obj = bpy.context.object
        obj.name, obj.scale = name, size
        obj.data.materials.append(material)
        return obj

    floor = box("floor", ground, (12, 40, 0.02), (0, 0, -0.011))
    floor.active_material.use_nodes = True
    node = next(n for n in floor.active_material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Base Color"].default_value = (0.2, 0.22, 0.3, 1)
    for x in (-LANE / 2, LANE / 2):  # lane borders, thin and solid
        box("border", mark["boundary"], (0.03, 40, 0.005), (x, 0, 0.003))
    for x in (-LANE, 0.0, LANE):  # lane centres, dashed
        for y in range(-6, 14, 2):
            box("centre", mark["centre"], (0.05, 0.8, 0.005), (x, y, 0.003))
    camera = scene.camera
    camera.data.type = "PERSP"
    camera.data.lens = 45
    camera.location = Vector((0, 8.5, 2.2))
    camera.rotation_euler = (Vector((0, 0, 0.55)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    armature = build_armature()
    bodies = {}
    for lion in LIONS:
        body = build_lion_mesh(lion, material)
        body.parent = armature
        body.modifiers.new("skeleton", "ARMATURE").object = armature
        bodies[lion] = body
    rig = Rig(armature, bodies)
    for name, (frames, params, only) in CLIPS.items():
        rig.add_clip(name, frames, params, only)
    rig.show("idle", 0)

    path = assets / "characters" / f"{NAME}.glb"
    export_glb(path, animated=True)
    check_glb(
        path,
        max_tris=12000,
        max_part_tris=6000,
        materials=["palette"],
        bones=BONES,
        skeletons=tuple(PERFORMERS),
        extra_bones=["root"] + COSTUME,
        clips=CLIPS,
        loops=LOOPS,
        heights={"lion_a": 1.48, "lion_b": 1.48},
        max_width=2.7,
        centred=0.05,
        max_seconds={"step_L": 0.6, "step_R": 0.6},
    )

    # what the file will show: the size of each lion and of the pair over every clip
    import numpy as np

    wide = {lion: [9.0, -9.0] for lion in LIONS}
    deep = [9.0, -9.0]
    spread = {}
    for clip in CLIPS:
        frames = CLIPS[clip][0]
        for frame in range(frames + 1):
            rig.show(clip, frame)
            for lion, body in bodies.items():
                evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
                mesh = evaluated.to_mesh()
                co = np.empty(len(mesh.vertices) * 3)
                mesh.vertices.foreach_get("co", co)
                evaluated.to_mesh_clear()
                spread[lion] = max(spread.get(lion, 0.0), co[0::3].max() - co[0::3].min())
                wide[lion] = [min(wide[lion][0], co[0::3].min()), max(wide[lion][1], co[0::3].max())]
                deep = [min(deep[0], co[1::3].min()), max(deep[1], co[1::3].max())]
    sizes = {lion: float(v) for lion, v in spread.items()}
    print(f"widest frame of each lion: {sizes}, pair {max(w[1] for w in wide.values()) - min(w[0] for w in wide.values()):.2f} m, length {deep[1] - deep[0]:.2f} m")
    stats = OUT / NAME / "stats.md"
    stats.write_text(
        stats.read_text()
        + "".join(f"- Note: lion {lion} is at most {sizes[lion]:.2f} m wide in any frame.\n" for lion in LIONS)
        + f"- Note: length over all clips {deep[1] - deep[0]:.2f} m.\n"
        + "".join(f"- Note: lion {lion} triangles: head {n['head']}, body {n['body']}, legs {n['legs']}.\n" for lion, n in TRIANGLES.items())
        + "- Note: `mouth` keys only the two X_jaw bones and `blink` only the two X_eyelids bones, so they can play on top of another clip.\n"
    )

    # pictures
    rig.show("idle", 0)
    setup_pictures(size=(720, 520))
    for view, direction in VIEWS.items():
        take_picture(OUT / NAME / f"{view}.png", direction, (0, 0, 0.75), 2.9 if view != "side" else 2.4)
    # the face, close up, from the lion's front left and a little above (lion a only), and the pair from the same side
    bodies["b"].hide_render = True
    setup_pictures(size=(720, 720))
    head = Vector((LIONS["a"], 0, 0)) + HEAD_C
    take_picture(OUT / NAME / "head_closeup.png", (0.55, -0.8, 0.3), head + Vector((0, 0, 0.02)), 1.15)
    bodies["b"].hide_render = False
    setup_pictures(size=(900, 640))
    take_picture(OUT / NAME / "pair_three_quarter.png", (0.5, -0.75, 0.5), (0, -0.1, 0.75), 3.4)
    chase_view(OUT / NAME / "chase_view.png")
    armature.location.x = -LANE / 2
    chase_view(OUT / NAME / "chase_view_lanes.png")
    armature.location.x = 0.0
    rig.show("idle", 0)
    strip(armature, "step_L", seconds(0.6), OUT / NAME / "step_L_strip.png", travel=LANE, window=(4.4, 2.2), pixels_per_metre=100, centre_z=0.85)
    strip(armature, "head_shake", seconds(0.6), OUT / NAME / "head_shake_strip.png", travel=0.0, window=(3.0, 2.2), pixels_per_metre=140, centre_z=0.85)


if __name__ == "__main__":
    main()
