from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Protocol


@dataclass
class ImageIn:
    data: str  # base64, no data: prefix
    mime: str


@dataclass
class ModelResult:
    text: str
    provider: str
    model: str
    latency_ms: int
    input_tokens: Optional[int] = None
    output_tokens: Optional[int] = None


class ProviderError(Exception):
    """A failure we can explain to the user without leaking upstream detail."""

    def __init__(self, code: str, message: str, status: int = 502, retry_after: Optional[int] = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.retry_after = retry_after


class Provider(Protocol):
    name: str
    model: str

    async def generate(
        self,
        *,
        system: str,
        prompt: str,
        image: Optional[ImageIn],
        max_output_tokens: int,
    ) -> ModelResult: ...
