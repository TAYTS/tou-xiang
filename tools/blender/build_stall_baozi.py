"""Hawker stall: baozi. Shares the cart with the other stall (see stall.py)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from stall import build_baozi, build  # noqa: E402

if __name__ == "__main__":
    build("stall_baozi", build_baozi, ["Baozi: wooden cart, red-and-white canopy, a closed stack of three bamboo steamers and an open stack piled with buns, a plate of buns, a bun sign on the front panel."], variant=("hawker_b", "_b"))
