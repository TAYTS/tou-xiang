"""A woman hawker, no hat: hair tied back in a big bun, a pink shirt and a jade apron. A colour variant of build_hawker.py. Clip: stir."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character  # noqa: E402
from hawker import deliver_hawker  # noqa: E402

HAWKER = Character(
    "hawker_b",
    skin="skin_light",
    hair_style="bun",
    shirt="pink",
    trim="lantern_red",
    long_trousers=True,
    apron="jade",
    holds="ladle",
    detail=0.64,
)

if __name__ == "__main__":
    deliver_hawker(HAWKER)
