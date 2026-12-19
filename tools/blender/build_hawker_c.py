"""An older uncle hawker, no hat: grey short hair under a red headband, a gold shirt and a dark blue apron. A colour variant of
build_hawker.py. Clip: stir."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character  # noqa: E402
from hawker import deliver_hawker  # noqa: E402

HAWKER = Character(
    "hawker_c",
    skin="skin_tan",
    hair="roof_slate",
    hair_style="short",
    shirt="gold",
    trim="deep_red",
    long_trousers=True,
    apron="night_navy",
    headband="lantern_red",
    holds="ladle",
    detail=0.62,
)

if __name__ == "__main__":
    deliver_hawker(HAWKER)
