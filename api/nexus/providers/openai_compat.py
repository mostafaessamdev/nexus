"""Any OpenAI-compatible vision endpoint. Same prompts, different wire format."""
from __future__ import annotations

import time
from typing import Optional

import httpx

from .base import ImageIn, ModelResult, ProviderError


class OpenAICompatProvider:
    name = "openai"

    def __init__(self, *, api_key: str, model: str, base_url: str, timeout: float):
        self.api_key = api_key
        self.model = model
        self.base_url = base_url
        self.timeout = timeout

    async def generate(
        self,
        *,
        system: str,
        prompt: str,
        image: Optional[ImageIn],
        max_output_tokens: int,
    ) -> ModelResult:
        started = time.monotonic()
        content: list[dict] = [{"type": "text", "text": prompt}]
        if image is not None:
            content.append(
                {"type": "image_url", "image_url": {"url": f"data:{image.mime};base64,{image.data}"}}
            )
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": content},
            ],
            "max_tokens": max_output_tokens,
        }
        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(f"{self.base_url}/chat/completions", headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise ProviderError("timeout", "The model took too long to answer. Try again.", 504) from exc
        except httpx.HTTPError as exc:
            raise ProviderError("network", "Could not reach the model service.", 502) from exc

        latency_ms = int((time.monotonic() - started) * 1000)
        try:
            body = response.json()
        except ValueError:
            body = None

        if response.status_code >= 400:
            if response.status_code in (401, 403):
                raise ProviderError("auth", "The model key was rejected. Check the key in settings.", 502)
            if response.status_code == 429:
                raise ProviderError("rate_limited", "The model is rate limited right now. Wait a moment.", 429, 20)
            raise ProviderError("upstream", "The model service failed. Try again in a moment.", 502)

        try:
            text = (body["choices"][0]["message"]["content"] or "").strip()
        except (KeyError, IndexError, TypeError):
            text = ""
        if not text:
            raise ProviderError("empty", "The model returned an empty answer. Try again.", 502)

        usage = (body or {}).get("usage") or {}
        return ModelResult(
            text=text,
            provider=self.name,
            model=(body or {}).get("model") or self.model,
            latency_ms=latency_ms,
            input_tokens=usage.get("prompt_tokens"),
            output_tokens=usage.get("completion_tokens"),
        )
