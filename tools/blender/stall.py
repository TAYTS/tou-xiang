"""The two hawker stalls (build_stall_baozi.py, build_stall_noodle.py): a wooden cart with a canopy.

Game axes, origin on the ground at the centre. The runner comes from -Z, so the front (the decorated side, the canopy
fringe and the sign) faces -Z. At most 1.2 m wide (X) and 1.0 m deep (Z); about 1.5 m tall with the canopy.
Steam is done in code: no steam geometry.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import Kit, deliver, to_blender  # noqa: E402

HAWKER_Z = 0.78  # where the game puts the hawker behind the cart's middle (he faces the runner)

COUNTER = 0.5  # top of the counter: low enough that the hawker behind it shows from the chase camera
FRONT = -0.46  # the counter's front edge (z)
WHEEL = 0.17  # wheel radius
CANOPY_EDGE = 0.07  # how far the fringe hangs below the front edge of the awning


def wheel(kit, side):
    """A spoked wheel on one side of the cart (side -1 or +1), its outer face at x = side * 0.58."""
    x0, x1 = (0.52, 0.58) if side > 0 else (-0.58, -0.52)
    kit.cylinder((x0, WHEEL, 0.0), (x1, WHEEL, 0.0), WHEEL, WHEEL, "wood_brown", sides=12)
    kit.cylinder((x0 - 0.005, WHEEL, 0.0), (x1 + 0.005, WHEEL, 0.0), 0.045, 0.045, "gold", sides=8)
    a0, a1, ends = (x1, x1 + 0.008, ("+",)) if side > 0 else (x0 - 0.008, x0, ("-",))
    for du, dv in ((0.145, 0.0), (0.0, 0.145)):  # two crossing lighter bars on the outside read as spokes
        kit.bar((-du, WHEEL - dv), (du, WHEEL + dv), 0.03, a0, a1, "skin_tan", axis="x", ends=ends)


def cart(kit, body, panel, canopy_colours, canopy_front, canopy_back, canopy_depth_front=-0.5, valance=True):
    """Wheels, body, counter, push handles, four posts and a sloping awning. Returns nothing; adds to `kit`."""
    for side in (-1, 1):
        wheel(kit, side)
    kit.box(-0.53, 0.53, 0.15, 0.19, -0.04, 0.04, "cloth_dark")  # axle
    kit.box(-0.5, 0.5, 0.17, 0.45, -0.42, 0.42, body, omit=("y-",))  # the cart body
    kit.box(-0.5, 0.5, 0.17, 0.21, -0.435, 0.435, "cloth_dark", omit=("y-",))  # dark skirt
    kit.box(-0.54, 0.54, 0.45, COUNTER, FRONT, 0.46, "skin_tan", top="wall_cream", omit=("y-",))  # counter top
    for x in (-0.38, 0.38):  # push handles at the back, and legs that hold the cart level
        kit.box(x - 0.025, x + 0.025, 0.3, 0.35, 0.42, 0.5, "wood_brown")
        kit.box(x - 0.03, x + 0.03, 0.0, 0.17, 0.34, 0.4, "wood_brown", omit=("y-",))
    # the front panel with a gold frame
    kit.box(-0.4, 0.4, 0.23, 0.42, -0.445, -0.42, panel, omit=("z+", "y-"))
    for x0, x1, y0, y1 in ((-0.4, 0.4, 0.40, 0.42), (-0.4, 0.4, 0.23, 0.25), (-0.4, -0.38, 0.23, 0.42), (0.38, 0.4, 0.23, 0.42)):
        kit.box(x0, x1, y0, y1, -0.455, -0.42, "gold", omit=("z+",))
    # posts and awning
    z0, z1 = canopy_depth_front, 0.5

    def awning_at(z):
        return canopy_front + (canopy_back - canopy_front) * (z - z0) / (z1 - z0)

    for x in (-0.52, 0.52):
        for z in (-0.42, 0.42):
            kit.box(x - 0.02, x + 0.02, COUNTER, awning_at(z) + 0.015, z - 0.02, z + 0.02, "wood_brown")
    count = len(canopy_colours)
    width = 1.16 / count
    for i in range(count):
        x0 = -0.58 + i * width
        c = canopy_colours[i]
        kit.face(
            [(x0, canopy_front + 0.03, z0), (x0 + width, canopy_front + 0.03, z0), (x0 + width, canopy_back + 0.03, z1), (x0, canopy_back + 0.03, z1)],
            (0, 1, 0),
            c,
        )
        if valance:  # a hanging triangle at the front edge
            kit.face(
                [(x0, canopy_front + 0.03, z0), (x0 + width / 2, canopy_front - CANOPY_EDGE, z0), (x0 + width, canopy_front + 0.03, z0)],
                (0, 0, -1),
                c,
            )
            kit.face(
                [(x0, canopy_front + 0.03, z0), (x0 + width / 2, canopy_front - CANOPY_EDGE, z0), (x0 + width, canopy_front + 0.03, z0)],
                (0, 0, 1),
                "deep_red",
            )
    kit.face([(-0.58, canopy_front, z0), (-0.58, canopy_back, z1), (0.58, canopy_back, z1), (0.58, canopy_front, z0)], (0, -1, 0), "deep_red")
    kit.face([(-0.58, canopy_front, z0), (-0.58, canopy_front + 0.03, z0), (-0.58, canopy_back + 0.03, z1), (-0.58, canopy_back, z1)], (-1, 0, 0), canopy_colours[0])
    kit.face([(0.58, canopy_front, z0), (0.58, canopy_front + 0.03, z0), (0.58, canopy_back + 0.03, z1), (0.58, canopy_back, z1)], (1, 0, 0), canopy_colours[-1])
    kit.face([(-0.58, canopy_back, z1), (0.58, canopy_back, z1), (0.58, canopy_back + 0.03, z1), (-0.58, canopy_back + 0.03, z1)], (0, 0, 1), "deep_red")


BASKET = 0.06  # height of one bamboo basket


def steamer(kit, cx, cz, count, r=0.2, lid=True, buns=False):
    """A stack of bamboo baskets standing on the counter. Returns the height of the top."""
    y = COUNTER
    for k in range(count):
        top = k == count - 1
        kit.stack([((cx, y, cz), r * 0.94, "skin_tan"), ((cx, y + BASKET * 0.82, cz), r * 0.96, "skin_tan" if not (top and buns) else "wood_brown")], sides=8, caps=(False, top and buns))
        kit.stack([((cx, y + BASKET * 0.77, cz), r * 1.05, "wood_brown"), ((cx, y + BASKET, cz), r * 1.05, "wood_brown")], sides=8)
        y += BASKET
    if lid:
        kit.ball((cx, y, cz), (r * 1.05, 0.045, r * 1.05), "skin_tan", sides=8, bands=4)
        kit.ball((cx, y + 0.045, cz), (0.025, 0.02, 0.025), "lantern_red", sides=6, bands=4)
        return y + 0.065
    return y


def bun(kit, x, y, z, r=0.06):
    kit.ball((x, y, z), (r, r * 0.85, r), "steam_white", sides=8, bands=5)
    kit.ball((x, y + r * 0.8, z), (0.012, 0.012, 0.012), "pink", sides=4, bands=3)  # the red dot on top


def build_baozi(kit):
    cart(
        kit,
        body="wood_brown",
        panel="deep_red",
        canopy_colours=["lantern_red", "steam_white"] * 4,
        canopy_front=1.46,
        canopy_back=1.56,
    )
    steamer(kit, -0.27, -0.02, 3, lid=True)  # a closed stack
    top = steamer(kit, 0.27, -0.02, 2, lid=False, buns=True)  # an open one, piled with buns
    for k in range(5):
        a = 2 * math.pi * k / 5
        bun(kit, 0.27 + math.cos(a) * 0.1, top + 0.03, -0.02 + math.sin(a) * 0.1)
    bun(kit, 0.27, top + 0.055, -0.02)
    # a little plate of buns at the front, and a bun on the front panel as the sign
    kit.stack([((0.0, COUNTER, -0.3), 0.1, "wood_brown"), ((0.0, COUNTER + 0.02, -0.3), 0.1, "wood_brown")], sides=8)
    for x in (-0.04, 0.04):
        bun(kit, x, COUNTER + 0.05, -0.3, r=0.04)
    kit.ball((0.0, 0.325, -0.445), (0.12, 0.07, 0.035), "steam_white", sides=10, bands=5)
    kit.ball((0.0, 0.385, -0.46), (0.025, 0.02, 0.012), "lantern_red", sides=6, bands=3)


def build_noodle(kit):
    cart(
        kit,
        body="jade",
        panel="wood_brown",
        canopy_colours=["lantern_red"] * 4,
        canopy_front=1.46,
        canopy_back=1.56,
        canopy_depth_front=-0.5,
    )
    # the big pot, low and wide, soup showing at the rim
    kit.stack([((-0.3, COUNTER, 0.0), 0.2, "roof_slate"), ((-0.3, COUNTER + 0.18, 0.0), 0.23, "roof_slate")], sides=10, caps=(False, False))
    kit.stack([((-0.3, COUNTER + 0.17, 0.0), 0.24, "gold"), ((-0.3, COUNTER + 0.2, 0.0), 0.24, "amber_light")], sides=10)
    kit.box(-0.55, -0.51, COUNTER + 0.11, COUNTER + 0.15, -0.04, 0.04, "cloth_dark")
    kit.box(-0.09, -0.05, COUNTER + 0.11, COUNTER + 0.15, -0.04, 0.04, "cloth_dark")
    # ladle leaning in the pot
    kit.cylinder((-0.32, COUNTER + 0.14, 0.02), (-0.14, COUNTER + 0.24, -0.12), 0.012, 0.012, "wood_brown", sides=5)
    kit.ball((-0.32, COUNTER + 0.19, 0.02), (0.045, 0.025, 0.045), "gold", sides=6, bands=4)
    # bowls: a stack, and one full of noodles
    for k in range(3):
        y = COUNTER + k * 0.04
        kit.stack(
            [((0.17, y, -0.22), 0.035, "steam_white"), ((0.17, y + 0.05, -0.22), 0.085, "lantern_red"), ((0.17, y + 0.057, -0.22), 0.088, "steam_white")],
            sides=8,
        )
    kit.stack(
        [((0.42, COUNTER, -0.25), 0.035, "steam_white"), ((0.42, COUNTER + 0.05, -0.25), 0.085, "lantern_red"), ((0.42, COUNTER + 0.057, -0.25), 0.088, "skin_light")],
        sides=8,
    )
    # chopsticks in a jade holder, to one side
    kit.stack([((0.42, COUNTER, 0.05), 0.04, "jade"), ((0.42, COUNTER + 0.07, 0.05), 0.045, "jade")], sides=8)
    for k in range(6):
        a = 2 * math.pi * k / 6
        kit.cylinder(
            (0.42 + math.cos(a) * 0.015, COUNTER + 0.05, 0.05 + math.sin(a) * 0.015),
            (0.42 + math.cos(a) * 0.05, COUNTER + 0.2, 0.05 + math.sin(a) * 0.05),
            0.007,
            0.007,
            "wood_brown" if k % 2 else "gold",
            sides=4,
        )
    # the sign: a gold bowl with two chopsticks
    kit.ball((0.0, 0.325, -0.45), (0.12, 0.07, 0.03), "gold", sides=10, bands=4)
    kit.bar((-0.06, 0.385), (0.1, 0.445), 0.02, -0.46, -0.44, "gold", axis="z", ends=("-",))
    kit.bar((0.0, 0.385), (0.16, 0.445), 0.02, -0.46, -0.44, "gold", axis="z", ends=("-",))


def game_view(name, assets, hawker_name="hawker", suffix=""):
    """Two pictures of the stall with its hawker (mid-stir) placed as the game places them, from the game camera: at (0, 2.4, -6)
    looking at (0, 0.8, 0), 60 degrees vertical (game_view.png), and the same view with a 16 degree lens (game_view_close.png)."""
    before = set(bpy.data.objects)
    hawker = assets / "characters" / f"{hawker_name}.glb"
    if not hawker.exists():
        raise SystemExit(f"{hawker} is missing: run build_hawker*.py first")
    bpy.ops.import_scene.gltf(filepath=str(hawker))
    new = [o for o in bpy.data.objects if o not in before]
    for root in (o for o in new if o.parent is None):
        # turned half way round about the vertical axis, so he faces the runner (-Z in the game)
        root.matrix_world = Matrix.Translation(Vector(to_blender((0, 0, HAWKER_Z)))) @ Matrix.Rotation(math.pi, 4, "Z") @ root.matrix_world
    armature = next(o for o in new if o.type == "ARMATURE")
    action = bpy.data.actions["stir"]
    armature.animation_data.action = action
    slots = getattr(action, "slots", None)
    if slots and hasattr(armature.animation_data, "action_slot"):
        armature.animation_data.action_slot = slots[0]
    scene = bpy.context.scene
    scene.frame_set(round(action.frame_range[0] + (action.frame_range[1] - action.frame_range[0]) * 0.3))
    camera = scene.camera
    camera.data.type = "PERSP"
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(60)
    camera.data.clip_start, camera.data.clip_end = 0.1, 50
    camera.location = Vector(to_blender((0, 2.4, -6)))
    camera.rotation_euler = (Vector(to_blender((0, 0.8, 0))) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.filepath = str(OUT / name / f"game_view{suffix}.png")
    bpy.ops.render.render(write_still=True)
    # the same camera with a narrow lens, to see the detail
    camera.data.angle = math.radians(16)
    scene.render.resolution_x, scene.render.resolution_y = 960, 720
    scene.render.filepath = str(OUT / name / f"game_view_close{suffix}.png")
    bpy.ops.render.render(write_still=True)
    for o in new:
        bpy.data.objects.remove(o)


def build(name, builder, notes, variant=None):
    """`variant` = (hawker file name, picture suffix): one more game view with another hawker."""
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    builder(kit)
    kit.finish(name, material)
    deliver(
        assets / "props" / f"{name}.glb",
        max_tris=3000,
        size=(560, 560),
        views={
            "front.png": dict(direction=(0, 0.3, -1), centre=(0, 0.75, 0), width=2.0),
            "side.png": dict(direction=(1, 0.2, 0), centre=(0, 0.75, 0), width=2.0),
            "back.png": dict(direction=(0, 0.3, 1), centre=(0, 0.75, 0), width=2.0),
        },
        inside={"x": (-0.6, 0.6), "z": (-0.5, 0.5), "y": (0.0, 1.7)},
        one_mesh=True,
        notes=[
            "Facing: the front (canopy fringe, sign, counter edge) faces -Z, towards the runner; the push handles are at +Z.",
            "Origin: on the ground at the centre of the cart.",
            *notes,
        ],
    )
    game_view(name, assets)
    if variant:
        game_view(name, assets, *variant)
