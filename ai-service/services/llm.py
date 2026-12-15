"""Gemini ve OpenAI uyumlu JSON/görüntü/ses istemcisi. Anahtar yoksa None döner."""

import base64
import json
import logging
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv

try:
    from google import genai
    from google.genai import types as genai_types
except ImportError:  # pragma: no cover
    genai = None
    genai_types = None

from settings import OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL, WHISPER_MODEL

logger = logging.getLogger(__name__)
_TIMEOUT = httpx.Timeout(40.0, connect=5.0)

_AI_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(_AI_ROOT.parent / ".env")
load_dotenv(_AI_ROOT / ".env", override=True)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

_AUDIO_MIME_BY_EXT = {
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".webm": "audio/webm",
    ".aac": "audio/aac",
}


def _openai_headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {OPENAI_API_KEY}"}


def _gemini_client():
    if not GEMINI_API_KEY or genai is None:
        return None
    return genai.Client(api_key=GEMINI_API_KEY)


def _resolve_audio_mime(filename: str, content_type: str) -> str:
    clean_ct = (content_type or "").split(";")[0].strip().lower()
    if clean_ct.startswith("audio/"):
        return clean_ct
    ext = Path(filename or "").suffix.lower()
    return _AUDIO_MIME_BY_EXT.get(ext, "audio/mp4")


def complete_json(system: str, user: str) -> dict | None:
    client = _gemini_client()
    if client is not None and genai_types is not None:
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=user,
                config=genai_types.GenerateContentConfig(
                    system_instruction=system,
                    temperature=0.3,
                    response_mime_type="application/json",
                ),
            )
            raw_text = (response.text or "").strip()
            if raw_text:
                return json.loads(raw_text)
        except Exception as exc:  # pragma: no cover
            logger.warning("Gemini JSON çağrısı başarısız: %s", exc)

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
        with httpx.Client(timeout=_TIMEOUT) as client_http:
            response = client_http.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers=_openai_headers(),
                json=payload,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            return json.loads(content)
    except (httpx.HTTPError, KeyError, json.JSONDecodeError, IndexError) as exc:
        logger.warning("OpenAI JSON çağrısı başarısız: %s", exc)
        return None


def transcribe_audio(filename: str, content: bytes, content_type: str) -> str | None:
    """Ses kaydındaki Türkçe konuşmayı (malzeme listesini) metne çevirir."""
    mime = _resolve_audio_mime(filename, content_type)

    if OPENAI_API_KEY:
        try:
            with httpx.Client(timeout=_TIMEOUT) as client_http:
                response = client_http.post(
                    f"{OPENAI_BASE_URL}/audio/transcriptions",
                    headers=_openai_headers(),
                    data={"model": WHISPER_MODEL, "language": "tr"},
                    files={"file": (filename or "voice.m4a", content, mime)},
                )
                response.raise_for_status()
                transcript = str(response.json().get("text") or "").strip()
                if transcript:
                    return transcript
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Whisper çağrısı başarısız: %s", exc)

    client = _gemini_client()
    if client is not None and genai_types is not None:
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[
                    genai_types.Part.from_bytes(data=content, mime_type=mime),
                    (
                        "Bu ses kaydındaki Türkçe konuşmayı birebir metne dök. "
                        "Sadece söylenen metni yaz, yorum veya açıklama ekleme."
                    ),
                ],
                config=genai_types.GenerateContentConfig(temperature=0.0),
            )
            transcript = (response.text or "").strip()
            if transcript:
                return transcript
        except Exception as exc:  # pragma: no cover
            logger.warning("Gemini ses çözümleme çağrısı başarısız: %s", exc)

    return None


def ocr_image(content: bytes, content_type: str) -> str | None:
    """Fiş veya mutfak görselindeki ham satırları/yiyecekleri metin olarak çıkarır."""
    mime = content_type.split(";")[0].strip().lower() if content_type else ""
    if not mime.startswith("image/"):
        mime = "image/jpeg"
    prompt_text = (
        "Bu görseldeki ürün satırlarını veya görünen yiyecekleri (miktar/birim varsa birlikte) "
        "sade metin olarak satır satır yaz. Yorum ekleme, madde işareti kullanma."
    )

    client = _gemini_client()
    if client is not None and genai_types is not None:
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[
                    genai_types.Part.from_bytes(data=content, mime_type=mime),
                    prompt_text,
                ],
                config=genai_types.GenerateContentConfig(temperature=0.0),
            )
            text = (response.text or "").strip()
            if text:
                return text
        except Exception as exc:  # pragma: no cover
            logger.warning("Gemini görüntü çağrısı başarısız: %s", exc)

    if not OPENAI_API_KEY:
        return None

    encoded = base64.b64encode(content).decode("ascii")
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
                    {"type": "text", "text": prompt_text},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{encoded}"}},
                ],
            },
        ],
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client_http:
            response = client_http.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers=_openai_headers(),
                json=payload,
            )
            response.raise_for_status()
            return str(response.json()["choices"][0]["message"]["content"])
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
        logger.warning("Görüntüden metin başarısız: %s", exc)
        return None