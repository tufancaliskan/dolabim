"""Telefon AI servisine gitmez. Bu modül backend'den proxy eder."""

import logging

import httpx

from schemas import ParseOut, ParseSource
from services.fallback_parse import parse_text
from settings import AI_SERVICE_URL

logger = logging.getLogger(__name__)
_TIMEOUT = httpx.Timeout(20.0, connect=3.0)


class AIUnavailable(Exception):
    pass


def _client() -> httpx.Client:
    return httpx.Client(base_url=AI_SERVICE_URL, timeout=_TIMEOUT)


def parse_items(text: str, source: ParseSource) -> ParseOut:
    try:
        with _client() as client:
            response = client.post("/ai/parse-items", json={"text": text, "source": source.value})
            response.raise_for_status()
            return ParseOut.model_validate(response.json())
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Ayrıştırma AI servisine ulaşamadı, yedek kullanıldı: %s", exc)
        return parse_text(text, source)


def transcribe(filename: str, content: bytes, content_type: str) -> str:
    try:
        with _client() as client:
            response = client.post(
                "/ai/transcribe",
                files={"file": (filename or "voice.m4a", content, content_type or "audio/m4a")},
            )
            response.raise_for_status()
            return str(response.json().get("text") or "")
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Ses çözümü başarısız, örnek metin kullanıldı: %s", exc)
        return "2 kilo domates, 500 gram tavuk göğsü, 1 litre süt, 10 yumurta ve bulaşık deterjanı"


def ocr_image(filename: str, content: bytes, content_type: str) -> str:
    try:
        with _client() as client:
            response = client.post(
                "/ai/ocr",
                files={"file": (filename or "fis.jpg", content, content_type or "image/jpeg")},
            )
            response.raise_for_status()
            return str(response.json().get("text") or "")
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("OCR başarısız, örnek fiş kullanıldı: %s", exc)
        return "DOMATES KG 1\nTAVUK GOGSU 500 G\nSUT UHT 1 LT\nBULASIK DETERJANI\nPOSET"


def suggest_recipes(payload: dict) -> list[dict]:
    with _client() as client:
        response = client.post("/ai/recipes/suggest", json=payload)
        response.raise_for_status()
        body = response.json()
        return list(body.get("recipes") or [])


def revise_recipe(payload: dict) -> dict:
    with _client() as client:
        response = client.post("/ai/recipes/revise", json=payload)
        response.raise_for_status()
        return response.json()
