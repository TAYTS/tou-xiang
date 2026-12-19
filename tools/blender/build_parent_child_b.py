"""A father with his daughter, hand in hand: a variant of build_parent_child.py. The father is tall, with short hair and a deep red
shirt; the daughter has two buns and a pink shirt. Clip: idle."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parent_child import deliver_pair_of, child_of, grown_up  # noqa: E402

FATHER = grown_up(
    "parent",
    height=1.18,
    skin="skin_tan",
    hair_style="short",
    shirt="deep_red",
    trim="gold",
    bottoms="night_navy",
    long_trousers=True,
    detail=0.5,
)
DAUGHTER = child_of(
    height=0.78,
    hair_style="buns",
    shirt="pink",
    trim="lantern_red",
    bottoms="roof_slate",
    detail=0.45,
)

if __name__ == "__main__":
    deliver_pair_of("parent_child_b", FATHER, DAUGHTER, view=(0.62, 1.95))
