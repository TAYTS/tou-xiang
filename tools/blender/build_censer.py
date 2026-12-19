"""env/censer.glb: a big bronze incense censer (香炉) on a low stone plinth, with sand inside (see temple.py).

Origin on the ground at the censer's centre; it stands at z = 9 in the temple forecourt (the game places it). The sand's top is exactly y = 0.92.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import deliver  # noqa: E402
from temple import CENSER_RIM_IN, SAND_Y, TempleKit, censer  # noqa: E402

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = TempleKit()
    censer(kit)
    kit.finish("censer", material)
    deliver(
        assets / "env" / "censer.glb",
        max_tris=2000,
        size=(560, 560),
        views={
            "front.png": dict(direction=(0, 0.2, -1), centre=(0, 0.6, 0), width=1.9),
            "side.png": dict(direction=(1, 0.2, 0), centre=(0, 0.6, 0), width=1.9),
            "back.png": dict(direction=(0, 0.2, 1), centre=(0, 0.6, 0), width=1.9),
            "top.png": dict(direction=(0, 1, -0.001), centre=(0, 0.6, 0), width=1.9),
            "ending_cam.png": dict(direction=(3.2, 1.38, -2.8), centre=(0, 0.6, 0), width=1.9),
        },
        height=1.2,
        inside={"x": (-0.76, 0.76), "z": (-0.76, 0.76), "y": (0, 1.2)},
        one_mesh=True,
        flat_top=dict(y=SAND_Y, width=1.0),
        notes=[
            "Origin: on the ground at the centre of the censer (plinth), x = 0, z = 0.",
            f"Sand: a flat disc, top at y = {SAND_Y} (the game plants the joss sticks there); the opening inside the rim is {2 * CENSER_RIM_IN:.2f} m across, the gold rim top is 0.04 m above the sand (so the near rim hides little of the sand from the ending camera).",
            "Colours: bronze = stone_dark body with wood_brown bands and legs, gold rim, gold studs and ear caps; sand = wall_cream; plinth = wall_cream shaded to a stone grey.",
        ],
    )
