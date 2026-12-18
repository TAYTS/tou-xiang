"""Compare two .glb files, ignoring the embedded picture: python3 compare_glb.py a.glb b.glb

Says whether the JSON (without the picture's own entries and the byte positions in the buffer) and the data of
every accessor are identical. Exit code 0 if they are, 1 if not. Needs no Blender.
"""

import json
import struct
import sys
from pathlib import Path


def read(path):
    data = Path(path).read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + length])
    return gltf, data[28 + length :]


def accessor_bytes(gltf, blob, accessor):
    view = gltf["bufferViews"][accessor["bufferView"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}[accessor["type"]]
    size = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[accessor["componentType"]] * width
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride", size)
    return b"".join(blob[start + i * stride : start + i * stride + size] for i in range(accessor["count"]))


def without_picture(gltf):
    """The JSON with the pictures' buffer views blanked and their byte positions dropped."""
    copy = json.loads(json.dumps(gltf))
    pictures = {i["bufferView"] for i in copy.get("images", []) if "bufferView" in i}
    for image in copy.get("images", []):
        image.pop("bufferView", None)
    views = copy.get("bufferViews", [])
    for index, view in enumerate(views):
        views[index] = {"picture": True} if index in pictures else {k: v for k, v in view.items() if k != "byteOffset"}
    for buffer in copy.get("buffers", []):
        buffer.pop("byteLength", None)
    return copy


def differences(a, b, where=""):
    if type(a) is not type(b):
        return [f"{where}: {a!r} != {b!r}"]
    if isinstance(a, dict):
        found = []
        for key in sorted(set(a) | set(b)):
            found += differences(a.get(key, "<missing>"), b.get(key, "<missing>"), f"{where}/{key}")
        return found
    if isinstance(a, list):
        if len(a) != len(b):
            return [f"{where}: {len(a)} entries != {len(b)} entries"]
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in differences(x, y, f"{where}[{i}]")]
    return [] if a == b else [f"{where}: {a!r} != {b!r}"]


def main(first, second):
    (a, blob_a), (b, blob_b) = read(first), read(second)
    problems = differences(without_picture(a), without_picture(b))
    for i, (x, y) in enumerate(zip(a["accessors"], b["accessors"])):
        if accessor_bytes(a, blob_a, x) != accessor_bytes(b, blob_b, y):
            problems.append(f"accessor {i} ({x['type']} x {x['count']}) holds different data")
    pictures = [
        (blob[v["byteOffset"] : v["byteOffset"] + v["byteLength"]] if "byteOffset" in v else blob[: v["byteLength"]])
        for gltf, blob in ((a, blob_a), (b, blob_b))
        for v in [gltf["bufferViews"][gltf["images"][0]["bufferView"]]]
    ]
    print(f"{len(a['accessors'])} accessors, {len(a.get('animations', []))} animations compared")
    print("picture:", "identical" if pictures[0] == pictures[1] else "different (ignored)")
    for line in problems:
        print("DIFFERENT", line)
    print("identical apart from the picture" if not problems else f"{len(problems)} differences")
    return 1 if problems else 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    sys.exit(main(*sys.argv[1:]))
