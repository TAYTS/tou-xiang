"""Two pictures with front views side by side: the street characters (out/street_characters.png) and the three parent/child
pairs (out/parent_child_variants.png) and the three hawkers (out/hawker_variants.png)."""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT  # noqa: E402

SHEETS = {
    "street_characters": ["child_a", "child_b", "parent_child", "hawker", "dancer", "crowd_a", "crowd_b", "crowd_c"],
    "parent_child_variants": ["parent_child", "parent_child_b", "parent_child_c"],
    "hawker_variants": ["hawker", "hawker_b", "hawker_c"],
}

if __name__ == "__main__":
    for sheet_name, names in SHEETS.items():
        tiles = []
        for name in names:
            image = bpy.data.images.load(str(OUT / name / "front.png"))
            w, h = image.size
            tiles.append(np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4))
        sheet = bpy.data.images.new(sheet_name, sum(t.shape[1] for t in tiles), h, alpha=True)
        sheet.pixels.foreach_set(np.concatenate(tiles, axis=1).ravel())
        sheet.filepath_raw = str(OUT / f"{sheet_name}.png")
        sheet.file_format = "PNG"
        sheet.save()
        print("wrote", sheet.filepath_raw)
