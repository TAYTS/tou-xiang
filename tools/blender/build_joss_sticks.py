"""The three joss sticks: upright, origin at the grip, one object per stick."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector  # noqa: E402

from common import (  # noqa: E402
    OUT,
    VIEWS,
    MeshBuilder,
    check_glb,
    ember_material,
    export_glb,
    out_dir,
    palette_material,
    reset_scene,
    setup_pictures,
    take_picture,
)

BELOW_GRIP, ABOVE_GRIP = 0.12, 0.40
RADIUS = 0.011
SPREAD_DEG = 9  # between neighbouring sticks


def build_sticks(materials):
    for i in range(3):
        angle = math.radians((i - 1) * SPREAD_DEG)
        along = Vector((math.sin(angle), 0, math.cos(angle)))
        m = MeshBuilder()

        def ring(at, radius, swatch):
            return (along * at, radius, radius, {}, swatch)

        m.tube(
            [
                ring(-BELOW_GRIP, RADIUS * 0.8, "lantern_red"),
                ring(0.06, RADIUS * 0.8, "lantern_red"),
                ring(0.06, RADIUS * 1.2, "skin_tan"),
                ring(ABOVE_GRIP - 0.035, RADIUS * 1.2, "skin_tan"),
            ],
            5,
            caps=(True, False),
        )
        m.tube(
            [
                ring(ABOVE_GRIP - 0.035, RADIUS * 1.5, "amber_light"),
                ring(ABOVE_GRIP - 0.01, RADIUS * 1.5, "amber_light"),
                ring(ABOVE_GRIP, RADIUS * 0.7, "amber_light"),
            ],
            5,
            material=1,
        )
        m.build(f"stick_{i + 1}", materials)


if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    build_sticks([palette_material(assets), ember_material()])
    path = assets / "characters" / "joss_sticks.glb"
    export_glb(path, animated=False)
    check_glb(path, max_tris=200, materials=["palette", "ember"])
    setup_pictures()
    for view, direction in VIEWS.items():
        take_picture(OUT / "joss_sticks" / f"{view}.png", direction, (0, 0, 0.14), 0.7)
