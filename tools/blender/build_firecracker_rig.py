"""A string of firecrackers laid in a zigzag across one lane, with a short fuse. One mesh, no rig; sparks and the blast
are done in code. Origin on the ground at the centre; at most 1.2 m wide (X), 0.6 m deep (Z), under 0.3 m high."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import Kit, deliver, to_blender  # noqa: E402

RADIUS = 0.02
LENGTH = 0.14
CORD = [(-0.45, -0.18), (-0.225, 0.18), (0.0, -0.18), (0.225, 0.18), (0.45, -0.18)]  # (x, z), a zigzag across the lane
SPACING = 0.062


def cracker(kit, at, along, colour):
    """A red cylinder with gold ends lying on the ground, starting at `at` (x, z) and running `along` (unit x, z)."""
    pts = [(at[0] + along[0] * d, RADIUS * 1.1, at[1] + along[1] * d) for d in (0.0, 0.012, LENGTH - 0.012, LENGTH)]
    r = RADIUS
    kit.tube(
        [
            (to_blender(pts[0]), r * 1.1, r * 1.1, {}, "gold"),
            (to_blender(pts[1]), r, r, {}, colour),
            (to_blender(pts[2]), r * 1.1, r * 1.1, {}, "gold"),
            (to_blender(pts[3]), r * 1.1, r * 1.1, {}, "gold"),
        ],
        5,
    )


def build_rig(kit):
    count = 0
    for (x0, z0), (x1, z1) in zip(CORD, CORD[1:]):
        length = math.hypot(x1 - x0, z1 - z0)
        d = ((x1 - x0) / length, (z1 - z0) / length)
        kit.bar((x0, z0), (x1, z1), 0.022, 0.0, 0.026, "gold", axis="y", ends=("+",))  # the cord
        n = (d[1], -d[0])  # sideways, on the ground
        steps = int(length / SPACING)
        for k in range(steps):
            side = 1 if k % 2 == 0 else -1
            t = (k + 0.5) * length / steps
            at = (x0 + d[0] * t, z0 + d[1] * t)
            cracker(kit, at, (n[0] * side, n[1] * side), "lantern_red" if count % 3 else "deep_red")
            count += 1
    # the short fuse: a dark twisted cord rising from the last end, with a glowing-orange tip
    end = (CORD[-1][0], 0.026, CORD[-1][1])
    path = [end, (0.5, 0.035, -0.22), (0.54, 0.07, -0.25), (0.56, 0.12, -0.27)]
    for a, b in zip(path, path[1:]):
        kit.cylinder(a, b, 0.011, 0.011, "hair_black", sides=4)
    kit.ball((0.56, 0.135, -0.27), (0.018, 0.018, 0.018), "amber_light", sides=6, bands=4)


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
        inside={"x": (-0.6, 0.6), "z": (-0.3, 0.3), "y": (0.0, 0.3)},
        one_mesh=True,
        notes=[
            "Lies across the lane on the ground: a zigzag cord with 36-ish firecrackers (red cylinders with gold ends) and a short fuse at the +X end.",
            "Facing: none, lies flat; origin on the ground at the centre.",
        ],
    )
