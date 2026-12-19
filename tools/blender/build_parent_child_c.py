"""A grandmother with her grandson, hand in hand: a variant of build_parent_child.py. The grandmother is a little shorter than a
parent, with grey hair in a bun and an orange shirt; the grandson has short hair and a gold shirt. Clip: idle."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parent_child import deliver_pair_of, child_of, grown_up  # noqa: E402

GRANDMOTHER = grown_up(
    "parent",
    height=1.02,
    hair="roof_slate",
    hair_style="bun",
    shirt="amber_light",
    trim="deep_red",
    bottoms="night_navy",
    long_trousers=True,
    detail=0.5,
)
GRANDSON = child_of(
    height=0.76,
    skin="skin_tan",
    hair_style="short",
    shirt="gold",
    trim="deep_red",
    bottoms="jade",
    detail=0.45,
)

if __name__ == "__main__":
    deliver_pair_of("parent_child_c", GRANDMOTHER, GRANDSON)
