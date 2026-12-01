"""Ortam değişkenleri. Kök .env dosyasını süreç açılırken yükler."""

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./kitchen.db")
AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://localhost:8001").rstrip("/")
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")
