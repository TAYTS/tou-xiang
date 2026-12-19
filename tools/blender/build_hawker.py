"""A hawker in an apron, stirring with a ladle in the right hand. The pot is not part of the model. Clip: stir."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character  # noqa: E402
from hawker import deliver_hawker  # noqa: E402

HAWKER = Character(
    "hawker",
    skin="skin_tan",
    shirt="lantern_red",
    trim="gold",
    long_trousers=True,
    apron="wall_cream",
    holds="ladle",
    hat=True,
    detail=0.64,
)

if __name__ == "__main__":
    deliver_hawker(HAWKER)
