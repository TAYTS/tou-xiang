"""props/table_round.glb: the kopitiam round marble table (see props.py). Instanced: one mesh, one material, no rig.

Origin on the ground at the centre; 0.75 m tall, the top 0.75 m across.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from props import TABLE_HEIGHT, table_round  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    table_round(kit)
    kit.finish("table_round", material)
    view = dict(centre=(0, 0.38, 0), width=1.0)
    deliver(
        assets / "props" / "table_round.glb",
        max_tris=600,
        size=(480, 480),
        views={
            "front.png": dict(direction=(0, 0.3, -1), **view),
            "side.png": dict(direction=(1, 0.3, 0), **view),
            "back.png": dict(direction=(0, 0.3, 1), **view),
        },
        height=TABLE_HEIGHT,
        inside={"x": (-0.375, 0.375), "z": (-0.375, 0.375), "y": (0.0, TABLE_HEIGHT)},
        instanced=True,
        notes=[
            "Origin: on the ground at the centre. 0.75 m tall; the top is 0.75 m across (wall_cream marble, a thin stone_dark edge band); wood_brown round pedestal with a 0.52 m foot.",
            "Facing: round, no front.",
        ],
    )
