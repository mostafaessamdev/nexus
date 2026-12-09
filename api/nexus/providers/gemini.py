"""Google Gemini provider.

Two wire formats, one env switch (GEMINI_API):

  generateContent (default) - the shape confirmed working against a live key:
      POST {base}/models/{model}:generateContent
      header x-goog-api-key
      body {contents:[{role,parts:[{text},{inline_data:{mime_type,data}}]}], systemInstruction, generationConfig}
      reply {candidates:[{content:{parts:[{text}]},finishReason}], usageMetadata}

  interactions - the newer surface the current docs recommend:
      POST {base}/interactions  (see interactions_create below)

Both are kept because a working key beats a document, and the docs beat memory.
"""
from __future__ import annotations

import asyncio
import os
import time
from typing import Optional

import httpx

from .base import ImageIn, ModelResult, ProviderError


class GeminiProvider:
    name = "gemini"

    def __init__(self, *, api_key: str, model: str, base_url: str, timeout: float, api_style: Optional[str] = None):
        self.api_key = api_key
        self.model = model
        self.base_url = base_url
        self.timeout = timeout
        self.api_style = (api_style or os.environ.get("GEMINI_API", "generateContent")).strip()

    async def generate(
        self,
        *,
        system: str,
        prompt: str,
        image: Optional[ImageIn],
        max_output_tokens: int,
    ) -> ModelResult:
        started = time.monotonic()
        if self.api_style == "interactions":
            url = f"{self.base_url}/interactions"
            payload = self._interactions_body(system, prompt, image, max_output_tokens)
        else:
            url = f"{self.base_url}/models/{self.model}:generateContent"
            payload = self._generate_body(system, prompt, image, max_output_tokens)

        headers = {"x-goog-api-key": self.api_key, "Content-Type": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(url, headers=headers, json=payload)
                # Capacity spikes return 503 UNAVAILABLE. One short retry usually clears it.
                if response.status_code in (500, 502, 503, 504):
                    await asyncio.sleep(1.4)
                    response = await client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise ProviderError(
                "timeout", "The model took too long to answer. Try again, or move closer and retry.", 504
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderError("network", "Could not reach the model service. Check the connection and retry.", 502) from exc

        latency_ms = int((time.monotonic() - started) * 1000)
        body = _safe_json(response)
        if response.status_code >= 400:
            import sys
            print(f"[gemini] {response.status_code} {str(body)[:400]}", file=sys.stderr, flush=True)
            raise _error_from_response(response.status_code, body)

        if self.api_style == "interactions":
            text, usage_in, usage_out, model_used = _parse_interactions(body, self.model)
        else:
            text, usage_in, usage_out, model_used = _parse_generate(body, self.model)

        if not text:
            raise ProviderError("empty", "The model returned no text. Try the capture again.", 502)
        return ModelResult(
            text=text,
            provider=self.name,
            model=model_used,
            latency_ms=latency_ms,
            input_tokens=usage_in,
            output_tokens=usage_out,
        )

    # ---- request bodies ----
    def _generate_body(self, system: str, prompt: str, image: Optional[ImageIn], max_output_tokens: int) -> dict:
        parts: list[dict] = [{"text": prompt}]
        if image is not None:
            parts.append({"inline_data": {"mime_type": image.mime, "data": image.data}})
        generation: dict = {
            "maxOutputTokens": max_output_tokens,
            "temperature": 0.3,
        }
        # measured: without this the flash models spend ~1300 thinking tokens and add ~7s.
        # The -lite models reject the field outright (400 invalid argument), so it is
        # only sent where it is accepted.
        if "lite" not in self.model.lower():
            generation["thinkingConfig"] = {"thinkingBudget": 0}
        return {
            "contents": [{"role": "user", "parts": parts}],
            "systemInstruction": {"parts": [{"text": system}]},
            "generationConfig": generation,
        }

    def _interactions_body(self, system: str, prompt: str, image: Optional[ImageIn], max_output_tokens: int) -> dict:
        parts: list[dict] = [{"type": "text", "text": prompt}]
        if image is not None:
            parts.append({"type": "image", "data": image.data, "mime_type": image.mime})
        return {
            "model": self.model,
            "input": parts,
            "system_instruction": system,
            "store": False,
            "generation_config": {"max_output_tokens": max_output_tokens},
        }


def _safe_json(response: httpx.Response):
    try:
        return response.json()
    except ValueError:
        return None


def _parse_generate(body, fallback_model: str):
    if not isinstance(body, dict):
        return "", None, None, fallback_model
    chunks: list[str] = []
    for candidate in body.get("candidates") or []:
        content = (candidate or {}).get("content") or {}
        for part in content.get("parts") or []:
            if isinstance(part, dict) and part.get("text") and not part.get("thought"):
                chunks.append(str(part["text"]))
    usage = body.get("usageMetadata") or {}
    return (
        "\n".join(chunks).strip(),
        usage.get("promptTokenCount"),
        usage.get("candidatesTokenCount"),
        body.get("modelVersion") or fallback_model,
    )


def _parse_interactions(body, fallback_model: str):
    if not isinstance(body, dict):
        return "", None, None, fallback_model
    chunks: list[str] = []
    for step in body.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") not in (None, "model_output"):
            continue
        for part in step.get("content") or []:
            if isinstance(part, dict) and part.get("type") == "text" and part.get("text"):
                chunks.append(str(part["text"]))
    usage = body.get("usage") or {}
    return (
        "\n".join(chunks).strip(),
        usage.get("total_input_tokens"),
        usage.get("total_output_tokens"),
        body.get("model") or fallback_model,
    )


def _error_from_response(status_code: int, body) -> ProviderError:
    message = ""
    reason = ""
    quota_ids: list[str] = []
    if isinstance(body, dict):
        error = body.get("error")
        if isinstance(error, dict):
            message = str(error.get("message") or "")
            details = error.get("details") or []
            for item in details:
                if not isinstance(item, dict):
                    continue
                if item.get("reason"):
                    reason = str(item["reason"])
                for violation in item.get("violations") or []:
                    if isinstance(violation, dict) and violation.get("quotaId"):
                        quota_ids.append(str(violation["quotaId"]))
    lowered = f"{message} {reason} {' '.join(quota_ids)}".lower()
    per_day = any("perday" in q.lower() or "per_day" in q.lower() for q in quota_ids)

    if status_code == 404 or "not_found" in lowered or "is not found" in lowered:
        return ProviderError(
            "model_unavailable",
            "This model is not available to this key. Set NEXUS_MODEL to a Flash model the key can use.",
            502,
        )
    if status_code == 429 or "resource_exhausted" in lowered or "quota" in lowered or "rate limit" in lowered:
        # A per-day free-tier quota does not clear in half a minute, so say so
        # plainly instead of telling the user to retry. A per-minute limit does.
        if per_day or "per day" in lowered:
            return ProviderError(
                "quota_exhausted",
                "The daily free limit for this model is used up. It resets at midnight Pacific time, "
                "around 10:00 in the morning Cairo time. Until then, a paid Gemini key or a different "
                "model removes the limit.",
                429,
                retry_after=3600,
            )
        return ProviderError(
            "rate_limited",
            "The model is rate limited right now. Wait about half a minute and try again.",
            429,
            retry_after=30,
        )
    if status_code in (401, 403) or "api_key_invalid" in lowered or "permission_denied" in lowered or "unauthenticated" in lowered:
        return ProviderError(
            "auth", "The model key was rejected. Check the key in settings, or the server's GEMINI_API_KEY.", 502
        )
    if status_code in (500, 502, 503, 504):
        return ProviderError(
            "model_busy", "The model is busy right now. Give it a few seconds and try again.", 503, retry_after=8
        )
    if status_code == 400:
        return ProviderError("bad_request", "The model rejected this request. Try a fresh capture.", 502)
    return ProviderError("upstream", "The model service failed. Try again in a moment.", 502)
