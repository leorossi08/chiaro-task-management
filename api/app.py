"""Entrypoint used by Vercel."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "src"))

from chiaro.main import app

# Vercel delivers the public path, /api included, despite the transform in vercel.json.
# With root_path the router drops the prefix, and still accepts paths without it.
app.root_path = "/api"

__all__ = ["app"]
