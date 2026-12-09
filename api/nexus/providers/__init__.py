from __future__ import annotations

from .base import ImageIn, ModelResult, Provider, ProviderError
from .gemini import GeminiProvider
from .openai_compat import OpenAICompatProvider

__all__ = ["ImageIn", "ModelResult", "Provider", "ProviderError", "build_provider"]


def build_provider(*, api_key: str, provider: str, model: str, timeout: float, openai_base_url: str, gemini_base_url: str, gemini_api_style: str = "generateContent"):
    if not api_key:
        raise ProviderError("not_configured", "No model key is configured on the server.", 503)
    if provider == "openai":
        return OpenAICompatProvider(api_key=api_key, model=model, base_url=openai_base_url, timeout=timeout)
    return GeminiProvider(
            api_key=api_key, model=model, base_url=gemini_base_url, timeout=timeout, api_style=gemini_api_style
        )
