"""Runtime configuration. Everything comes from the environment; no secrets in code."""
from __future__ import annotations

import os


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


DEFAULT_MODELS = {
    "gemini": "gemini-3.5-flash",
    "openai": "gpt-4.1-mini",
}


class Settings:
    def __init__(self) -> None:
        self.provider = (os.environ.get("NEXUS_PROVIDER") or "gemini").strip().lower()
        self.gemini_api_key = (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()
        self.openai_api_key = (os.environ.get("OPENAI_API_KEY") or "").strip()
        self.openai_base_url = (os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
        self.gemini_base_url = (
            os.environ.get("GEMINI_BASE_URL") or "https://generativelanguage.googleapis.com/v1beta"
        ).rstrip("/")
        self.model = (os.environ.get("NEXUS_MODEL") or "").strip() or DEFAULT_MODELS.get(self.provider, "")
        self.gemini_api_style = (os.environ.get("GEMINI_API") or "generateContent").strip()
        self.timeout = _float("NEXUS_TIMEOUT", 50.0)
        self.max_image_bytes = _int("NEXUS_MAX_IMAGE_BYTES", 6_000_000)
        self.rate_per_min = _int("NEXUS_RATE_PER_MIN", 15)
        self.daily_cap = _int("NEXUS_DAILY_CAP", 400)
        self.allow_browser_key = _bool("NEXUS_ALLOW_BROWSER_KEY", True)
        self.allowed_origins = [o.strip() for o in (os.environ.get("NEXUS_ALLOWED_ORIGINS") or "").split(",") if o.strip()]

    @property
    def server_key(self) -> str:
        if self.provider == "gemini":
            return self.gemini_api_key
        if self.provider == "openai":
            return self.openai_api_key
        return ""

    @property
    def configured(self) -> bool:
        return bool(self.server_key)

    def resolve_key(self, browser_key: str | None) -> str:
        """Server key wins. A key typed into the setup screen is used only when the
        server has none and browser keys are allowed."""
        if self.server_key:
            return self.server_key
        if self.allow_browser_key and browser_key:
            return browser_key.strip()
        return ""


settings = Settings()
