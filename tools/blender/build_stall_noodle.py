"""Hawker stall: noodle. Shares the cart with the other stall (see stall.py)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from stall import build_noodle, build  # noqa: E402

if __name__ == "__main__":
    build("stall_noodle", build_noodle, ["Noodle: jade cart, red canopy, big pot with soup and a ladle, stacked bowls and one full bowl, chopsticks in a jade holder, a gold bowl sign on the front panel."], variant=("hawker_c", "_c"))
