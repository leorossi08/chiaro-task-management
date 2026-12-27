"""Entrypoint used by Vercel."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "src"))

from chiaro.main import app

__all__ = ["app"]
