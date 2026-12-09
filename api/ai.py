"""Vercel function entrypoint. Vercel's Python runtime serves the ASGI `app` object."""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from nexus.main import app  # noqa: E402  (path set up above)

__all__ = ["app"]
