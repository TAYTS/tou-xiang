"""Background adult a. Shares one build with the other two crowd models (see crowd.py)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from crowd import build  # noqa: E402

if __name__ == "__main__":
    build("crowd_a")
