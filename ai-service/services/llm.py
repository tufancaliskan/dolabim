"""OpenAI uyumlu sohbet, Whisper ve görüntüden metin. Anahtar yoksa None döner."""

import base64
import json
import logging

import httpx

from settings import OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL, WHISPER_MODEL

logger = logging.getLogger(__name__)
_TIMEOUT = httpx.Timeout(40.0, connect=5.0)


def _headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {OPENAI_API_KEY}"}


def complete_json(system: str, user: str) -> dict | None:
    if not OPENAI_API_KEY:
        return None
    payload = {
        "model": OPENAI_MODEL,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            response = client.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers=_headers(),
                json=payload,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            return json.loads(content)
    except (httpx.HTTPError, KeyError, json.JSONDecodeError, IndexError) as exc:
        logger.warning("LLM JSON çağrısı başarısız: %s", exc)
        return None


def transcribe_audio(filename: str, content: bytes, content_type: str) -> str | None:
    if not OPENAI_API_KEY:
        return None
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            response = client.post(
                f"{OPENAI_BASE_URL}/audio/transcriptions",
                headers=_headers(),
                data={"model": WHISPER_MODEL, "language": "tr"},
                files={"file": (filename or "voice.m4a", content, content_type or "audio/m4a")},
            )
            response.raise_for_status()
            return str(response.json().get("text") or "")
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Whisper çağrısı başarısız: %s", exc)
        return None


def ocr_image(content: bytes, content_type: str) -> str | None:
    """Fiş fotoğrafındaki ham satırları ister. Kısaltma temizliği bir sonraki adımda yapılır."""
    if not OPENAI_API_KEY:
        return None
    encoded = base64.b64encode(content).decode("ascii")
    mime = content_type if content_type.startswith("image/") else "image/jpeg"
    payload = {
        "model": OPENAI_MODEL,
        "temperature": 0,
        "messages": [
            {
                "role": "system",
                "content": "Fiş görselindeki satırları olduğu gibi aktar. Yorum ekleme, madde işareti kullanma.",
            },
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Bu market fişinin ham metnini satır satır yaz."},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{encoded}"}},
                ],
            },
        ],
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            response = client.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers=_headers(),
                json=payload,
            )
            response.raise_for_status()
            return str(response.json()["choices"][0]["message"]["content"])
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
        logger.warning("Görüntüden metin başarısız: %s", exc)
        return None
