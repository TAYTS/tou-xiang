"""A parent and a child standing side by side, hand in hand. Two skeletons in one file: the parent's bones
are the normal 18, the child's have `child_` in front. Clip: idle. The look of this pair; the others are
build_parent_child_b.py and build_parent_child_c.py."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parent_child import deliver_pair_of, child_of, grown_up  # noqa: E402

PARENT = grown_up(
    "parent",
    hair_style="ponytail",
    shirt="pink",
    trim="gold",
    bottoms="cloth_dark",
    long_trousers=True,
    detail=0.5,
)
CHILD = child_of(
    height=0.8,
    hair_style="pigtails",
    shirt="amber_light",
    trim="deep_red",
    bottoms="night_navy",
    detail=0.45,
)

if __name__ == "__main__":
    deliver_pair_of("parent_child", PARENT, CHILD)
