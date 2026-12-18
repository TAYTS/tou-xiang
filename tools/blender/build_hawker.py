"""A hawker in an apron, stirring with a ladle in the right hand. The pot is not part of the model. Clip: stir."""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi import Character, Pose, seconds  # noqa: E402
from street import deliver, plant_feet, wave  # noqa: E402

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

STIRS = 2  # circles in one loop


def stir(t):
    a = 2 * math.pi * STIRS * t
    s, c = math.sin(a), math.cos(a)
    p = Pose()
    p.turn("hips", 0, 0, 3 * c)
    plant_feet(p, 0, 3 * c)
    p.turn("spine", 6 + 1.5 * s, 0, -2 * c)
    p.turn("chest", 3, 0, -2 * c)
    p.turn("head", 12 + 2 * s, 0, 3 * c)
    # the right hand and the ladle go round over the pot; the bowl draws a circle about 0.4 m up, 0.33 m ahead
    p.reach("R", left=-0.07 + 0.015 * c, forward=0.17 + 0.015 * s, up=0.45)
    p.prop = (-75 - 8 * s, -8 - 8 * c)
    p.reach("L", left=0.21, forward=0.03, up=0.31, elbow_out=1.4)
    return p


CLIPS = {"stir": (seconds(2.0), stir)}

if __name__ == "__main__":
    deliver(HAWKER, CLIPS, loops=("stir",), max_tris=3000, picture=("stir", 0), extra=[("stir_mid.png", "side", "stir", seconds(2.0) // 8)])
