"""props/lantern_yuanbao.glb: a cluster of five 元宝 (gold ingot) lanterns hung at different heights from one cord (see props.py).

Origin: the top of the cord, like lantern_red.glb, so it hangs from the same hooks. Static, palette material, no texture.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from props import lantern_yuanbao  # noqa: E402
from street_kit import Kit, deliver  # noqa: E402

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    lantern_yuanbao(kit)
    kit.finish("lantern_yuanbao", material)
    view = dict(centre=(0, -0.58, 0), width=1.4)
    deliver(
        assets / "props" / "lantern_yuanbao.glb",
        max_tris=1000,
        size=(520, 700),
        views={
            "front.png": dict(direction=(0, 0.08, -1), **view),
            "side.png": dict(direction=(1, 0.08, 0), **view),
            "back.png": dict(direction=(0, 0.08, 1), **view),
        },
        inside={"x": (-0.4, 0.4), "y": (-1.2, 0.0), "z": (-0.4, 0.4)},
        max_width=0.8,
        one_mesh=True,
        notes=[
            "Origin: the top of the cord (it hangs from there, like lantern_red.glb). Total drop and width are in the Size line (at most 1.2 m and 0.8 m).",
            "Five ingot lanterns (gold boat-shaped body with curled tips, amber_light hump, short red tassel with a gold knot) at five heights, left and right of the cord, each on its own thread from the cord.",
            "Facing: no front; seen the same from -Z and +Z. Static, one mesh, palette material only, no texture.",
        ],
    )
