"""One picture with the front views of the street characters side by side (out/street_characters.png)."""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT  # noqa: E402

NAMES = ["child_a", "child_b", "parent_child", "hawker", "dancer", "crowd_a", "crowd_b", "crowd_c"]

if __name__ == "__main__":
    tiles = []
    for name in NAMES:
        image = bpy.data.images.load(str(OUT / name / "front.png"))
        w, h = image.size
        tiles.append(np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4))
    sheet = bpy.data.images.new("sheet", sum(t.shape[1] for t in tiles), h, alpha=True)
    sheet.pixels.foreach_set(np.concatenate(tiles, axis=1).ravel())
    sheet.filepath_raw = str(OUT / "street_characters.png")
    sheet.file_format = "PNG"
    sheet.save()
    print("wrote", sheet.filepath_raw)
