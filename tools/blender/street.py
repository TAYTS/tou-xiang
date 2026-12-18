"""Shared by the street characters: the idle motions and the delivery steps every model script runs."""

import math

import bpy
from chibi import BONES, Pose, add_clip, add_pair_clip, build_character, palm, show_clip
from common import OUT, VIEWS, check_glb, export_glb, out_dir, palette_material, reset_scene, setup_pictures, take_picture


def wave(t, cycles=1.0, shift=0.0):
    return math.sin(2 * math.pi * (t * cycles + shift))


def plant_feet(p, roll=0.0, yaw=0.0):
    """Undo a turn of the hips in the legs, so the feet stay where they are."""
    for side in "LR":
        p.turn(f"upper_leg_{side}", 0, -roll, -yaw)


def deliver(character, clips, loops, max_tris, picture=("idle", 0), notes=(), width=1.35, extra=()):
    """Build `character` with its `clips` {name: (frames, pose_at)}, export, check, and take the pictures."""
    assets = out_dir()
    reset_scene()
    armature, body = build_character(character, palette_material(assets))
    for clip, (frames, pose_at) in clips.items():
        add_clip(armature, body, clip, frames, pose_at, character.height)
    show_clip(armature, None, 0)
    path = assets / "characters" / f"{character.name}.glb"
    export_glb(path, animated=True)
    check_glb(path, max_tris=max_tris, materials=["palette"], bones=BONES, clips=clips, loops=loops, height=character.height)
    if notes:
        stats = OUT / character.name / "stats.md"
        stats.write_text(stats.read_text() + "".join(f"- Note: {n}\n" for n in notes))
    show_clip(armature, *picture)
    setup_pictures()
    for view, direction in VIEWS.items():
        take_picture(OUT / character.name / f"{view}.png", direction, (0, 0, character.height / 2), width * character.height / 1.1)
    for file, view, clip, frame in extra:
        show_clip(armature, clip, frame)
        take_picture(OUT / character.name / file, VIEWS[view], (0, 0, character.height / 2), width * character.height / 1.1)


def deliver_pair(name, first, second, clip, max_tris, max_width, loops=("idle",), hands=("L", "R")):
    """Two people who hold hands, in one file. `clip` is (frames, first_at, second_at), see `add_pair_clip`.

    `first` stands at the left of the picture's centre, `second` at its right; each Character says where (`at`).
    """
    frames, first_at, second_at = clip
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    a, a_body = build_character(first, material)
    b, b_body = build_character(second, material)
    add_pair_clip((a, a_body, first.height), (b, b_body, second.height), "idle", frames, first_at, second_at, hands)
    path = assets / "characters" / f"{name}.glb"
    export_glb(path, animated=True)
    check_glb(
        path,
        max_tris=max_tris,
        materials=["palette"],
        bones=BONES,
        clips={"idle": None},
        loops=loops,
        skeletons=(first.prefix, second.prefix),
        heights={f"{first.name}_mesh": first.height, f"{second.name}_mesh": second.height},
        max_width=max_width,
        centred=0.05,
    )
    # play the clip back and measure what the file will show: the gap between the two palms, and the width
    worst, low, high = 0.0, 0.0, 0.0
    depsgraph = bpy.context.evaluated_depsgraph_get
    for frame in range(frames + 1):
        show_clip(a, "idle", frame)
        show_clip(b, "idle", frame)
        bpy.context.view_layer.update()
        worst = max(worst, (palm(a, hands[0], first.height) - palm(b, hands[1], second.height)).length)
        for body in (a_body, b_body):
            evaluated = body.evaluated_get(depsgraph())
            mesh = evaluated.to_mesh()
            xs = [v.co.x for v in mesh.vertices]
            low, high = min(low, *xs), max(high, *xs)
            evaluated.to_mesh_clear()
    print(f"{name}: largest gap between the palms {worst * 100:.2f} cm, width over the clip {high - low:.3f} m")
    if worst > 0.02 or high - low > max_width:
        raise SystemExit(f"{name}: the hands drift apart or the pair is too wide")
    stats = OUT / name / "stats.md"
    stats.write_text(
        stats.read_text()
        + f"- Note: the palms stay within {worst * 100:.1f} cm of each other in every frame of `idle`.\n"
        + f"- Note: width over the whole clip {high - low:.2f} m.\n"
    )
    show_clip(a, "idle", 0)
    show_clip(b, "idle", 0)
    setup_pictures(size=(720, 560))
    for view, direction in VIEWS.items():
        take_picture(OUT / name / f"{view}.png", direction, (0, 0, 0.55), 1.75)
