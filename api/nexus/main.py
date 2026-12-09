"""NEXUS backend: one FastAPI app, one POST endpoint, three real modes.

Served two ways, same code:
  - Vercel: api/ai.py exposes this ASGI app as a Python function at /api/ai
  - Self-hosted: uvicorn api.ai:app, which also serves the built frontend from web/dist
"""
from __future__ import annotations

import base64
import binascii
import re
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from .config import settings
from .limits import Limiter
from .prompts import ask_system, describe_system, prompt_for, read_system
from .providers import ImageIn, ProviderError, build_provider

VERSION = "1.0.0"
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_QUESTION_CHARS = 500

limiter = Limiter(settings.rate_per_min, settings.daily_cap)
app = FastAPI(title="NEXUS API", version=VERSION, docs_url=None, redoc_url=None, openapi_url=None)

# The public frontend is a static build on GitHub Pages, so the API has to answer
# cross-origin preflights from that origin. NEXUS_ALLOWED_ORIGINS adds more.
DEFAULT_ORIGINS = [
    "https://mostafaessamdev.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8137",
    "http://127.0.0.1:8137",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(DEFAULT_ORIGINS + settings.allowed_origins)),
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "x-nexus-key"],
    max_age=86400,
)


class AiRequest(BaseModel):
    op: str = Field(default="describe")
    image: Optional[str] = None
    mime: Optional[str] = None
    lang: str = "en"
    question: Optional[str] = None
    detail: str = "standard"


def _client_id(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _error(code: str, message: str, status: int, retry_after: Optional[int] = None) -> JSONResponse:
    body = {"ok": False, "error": {"code": code, "message": message}}
    headers = {"Cache-Control": "no-store"}
    if retry_after:
        body["error"]["retry_after"] = retry_after
        headers["Retry-After"] = str(retry_after)
    return JSONResponse(body, status_code=status, headers=headers)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


def _status_body() -> dict:
    return {
        "ok": True,
        "configured": settings.configured,
        "provider": settings.provider,
        "model": settings.model,
        "browser_key_allowed": settings.allow_browser_key,
        "max_image_bytes": settings.max_image_bytes,
        "remaining_today": limiter.remaining_today(),
        "version": VERSION,
    }


@app.get("/api/ai")
async def status() -> JSONResponse:
    return JSONResponse(_status_body())


@app.get("/api/status")
async def status_alias() -> JSONResponse:
    return JSONResponse(_status_body())


@app.post("/api/ai")
async def ai(request: Request, payload: AiRequest) -> JSONResponse:
    op = (payload.op or "").strip().lower()
    if op == "status":
        return JSONResponse(_status_body())
    if op not in ("describe", "ask", "read"):
        return _error("bad_op", "Unknown operation.", 400)

    lang = (payload.lang or "en").strip().lower()[:8] or "en"
    detail = (payload.detail or "standard").strip().lower()
    if detail not in ("brief", "standard", "detailed"):
        detail = "standard"

    question = (payload.question or "").strip()
    if op == "ask" and not question:
        return _error("no_question", "Type or say a question first.", 400)
    if len(question) > MAX_QUESTION_CHARS:
        return _error("question_too_long", "That question is too long. Keep it under 500 characters.", 400)

    image = None
    if op in ("describe", "ask", "read"):
        if not payload.image:
            return _error("no_image", "No photo was captured. Take a photo first.", 400)
        mime = (payload.mime or "image/jpeg").strip().lower()
        if mime not in ALLOWED_MIME:
            return _error("bad_mime", "Unsupported image type.", 415)
        raw = payload.image
        if raw.startswith("data:"):
            raw = raw.split(",", 1)[-1]
        if len(raw) * 3 // 4 > settings.max_image_bytes:
            return _error("too_large", "That photo is too large. Try a smaller capture.", 413)
        try:
            base64.b64decode(raw, validate=True)
        except (binascii.Error, ValueError):
            return _error("bad_image", "The photo could not be read. Take it again.", 400)
        image = ImageIn(data=raw, mime=mime)

    allowed, retry_after, reason = limiter.check(_client_id(request))
    if not allowed:
        if reason == "daily":
            return _error("daily_cap", "The daily limit for this deployment is used up. Try again tomorrow.", 429, retry_after)
        return _error("rate_limited", "Too many requests just now. Wait a few seconds and retry.", 429, retry_after)

    browser_key = request.headers.get("x-nexus-key")
    api_key = settings.resolve_key(browser_key)
    if not api_key:
        return _error(
            "not_configured",
            "No model key is set up yet. Add one in settings, or set GEMINI_API_KEY on the server.",
            503,
        )

    system = {
        "describe": describe_system(lang, detail),
        "ask": ask_system(lang),
        "read": read_system(lang),
    }[op]
    prompt = prompt_for(op, lang, detail, question)
    max_tokens = {"describe": 1024, "ask": 900, "read": 1800}[op]

    try:
        provider = build_provider(
            api_key=api_key,
            provider=settings.provider,
            model=settings.model,
            timeout=settings.timeout,
            openai_base_url=settings.openai_base_url,
            gemini_base_url=settings.gemini_base_url,
            gemini_api_style=settings.gemini_api_style,
        )
        result = await provider.generate(
            system=system, prompt=prompt, image=image, max_output_tokens=max_tokens
        )
    except ProviderError as exc:
        return _error(exc.code, exc.message, exc.status, exc.retry_after)
    except Exception:  # never leak a stack trace or upstream body to the client
        return _error("server", "Something went wrong on the server. Try again.", 500)

    body = {
        "ok": True,
        "op": op,
        "provider": result.provider,
        "model": result.model,
        "latency_ms": result.latency_ms,
        "usage": {"input_tokens": result.input_tokens, "output_tokens": result.output_tokens},
    }
    body.update(parse_result(op, result.text))
    return JSONResponse(body)


def parse_result(op: str, text: str) -> dict:
    """Tolerant parsing: if the model drifts from the requested shape, the raw
    text is still returned so the user always hears something real."""
    cleaned = text.replace("\r\n", "\n").strip()
    if op == "read":
        lang_line = ""
        lines = cleaned.split("\n")
        if lines and re.match(r"^\s*LANG\s*:", lines[-1], re.IGNORECASE):
            lang_line = lines[-1].split(":", 1)[1].strip()
            lines = lines[:-1]
        transcription = "\n".join(lines).strip()
        return {"text": transcription, "lang_detected": lang_line}

    fields = _labelled_blocks(cleaned)
    if op == "ask":
        answer = fields.get("ANSWER") or cleaned
        detail = fields.get("DETAIL", "")
        if detail.strip().lower() in ("none", "لا", "n/a"):
            detail = ""
        return {"text": answer, "summary": answer, "detail": detail}

    summary = fields.get("SUMMARY", "")
    detail = fields.get("DETAIL", "")
    items_raw = fields.get("ITEMS", "")
    items = [i.strip(" .") for i in re.split(r"[;\n]", items_raw) if i.strip(" .") and i.strip().lower() != "none"]
    if not summary and not detail:
        return {"text": cleaned, "summary": "", "detail": cleaned, "items": []}
    return {
        "text": " ".join(x for x in (summary, detail) if x).strip(),
        "summary": summary,
        "detail": detail,
        "items": items[:6],
    }


def _labelled_blocks(text: str) -> dict[str, str]:
    pattern = re.compile(r"^\s*(SUMMARY|DETAIL|ITEMS|ANSWER)\s*:\s*(.*)$", re.IGNORECASE)
    found: dict[str, list[str]] = {}
    current: Optional[str] = None
    for line in text.split("\n"):
        match = pattern.match(line)
        if match:
            current = match.group(1).upper()
            found[current] = [match.group(2)]
        elif current:
            found[current].append(line)
    return {key: "\n".join(value).strip() for key, value in found.items()}


# ---- static frontend (self-hosted / docker / local dev only) ----
_DIST = Path(__file__).resolve().parents[2] / "web" / "dist"
if _DIST.is_dir():
    from fastapi.staticfiles import StaticFiles

    app.mount("/assets", StaticFiles(directory=_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def spa(full_path: str):
        if full_path.startswith("api/"):
            return JSONResponse({"ok": False, "error": {"code": "not_found", "message": "No such endpoint."}}, 404)
        candidate = _DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_DIST / "index.html")
