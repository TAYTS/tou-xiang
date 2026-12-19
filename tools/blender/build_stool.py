"""props/stool.glb: the red plastic kopitiam stool (see props.py). Instanced: one mesh, one material, no rig.

Origin on the ground at the centre; 0.45 m tall, the round seat 0.30 m across.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from props import STOOL_HEIGHT, stool  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    stool(kit)
    kit.finish("stool", material)
    view = dict(centre=(0, 0.23, 0), width=0.62)
    deliver(
        assets / "props" / "stool.glb",
        max_tris=400,
        size=(480, 480),
        views={
            "front.png": dict(direction=(0, 0.3, -1), **view),
            "side.png": dict(direction=(1, 0.3, 0), **view),
            "back.png": dict(direction=(0, 0.3, 1), **view),
        },
        height=STOOL_HEIGHT,
        inside={"x": (-0.2, 0.2), "z": (-0.2, 0.2), "y": (0.0, STOOL_HEIGHT)},
        instanced=True,
        notes=[
            "Origin: on the ground at the centre. 0.45 m tall; the round seat is 0.30 m across with a small hand hole (deep_red) in the middle; the four legs splay out to 0.25 m between feet, joined by a ring brace.",
            "Colour: lantern_red, deep_red in the hole and on the brace. Facing: round, no front.",
        ],
    )
