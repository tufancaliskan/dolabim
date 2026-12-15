"""STT, OCR ve tarif motoru. Telefon bu servise doğrudan bağlanmaz."""

from fastapi import FastAPI, File, HTTPException, UploadFile

from schemas import (
    ParseIn,
    ParseOut,
    RecipeChatIn,
    RecipeChatOut,
    ReviseIn,
    ReviseOut,
    SuggestIn,
    SuggestOut,
    TextOut,
)
from services.chef_chat import ask_recipe_chef
from services.llm import ocr_image, transcribe_audio
from services.parse_items import parse_items
from services.recipe_engine import revise, suggest

app = FastAPI(title="Akıllı Mutfak AI", version="0.1.0")

_MOCK_VOICE = "2 kilo domates, 500 gram tavuk göğsü, 1 litre süt, 10 yumurta ve bulaşık deterjanı"
_MOCK_RECEIPT = "DOMATES KG 1\nTAVUK GOGSU 500 G\nSUT UHT 1 LT\nYUMURTA 10 AD\nBULASIK DETERJANI\nPOSET"


@app.get("/")
def root() -> dict:
    return {"service": "Akıllı Mutfak AI", "health": "/health"}


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/ai/parse-items", response_model=ParseOut)
def parse_endpoint(body: ParseIn) -> ParseOut:
    return parse_items(body.text, body.source)


@app.post("/ai/transcribe", response_model=TextOut)
async def transcribe_endpoint(file: UploadFile = File(...)) -> TextOut:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Ses kaydı boş")
    text = transcribe_audio(file.filename or "voice.m4a", content, file.content_type or "audio/m4a")
    if text:
        return TextOut(text=text, source="whisper")
    return TextOut(text=_MOCK_VOICE, source="mock")


@app.post("/ai/ocr", response_model=TextOut)
async def ocr_endpoint(file: UploadFile = File(...)) -> TextOut:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Görüntü boş")
    text = ocr_image(content, file.content_type or "image/jpeg")
    if text:
        return TextOut(text=text, source="vision")
    return TextOut(text=_MOCK_RECEIPT, source="mock")


@app.post("/ai/recipes/suggest", response_model=SuggestOut)
def suggest_endpoint(body: SuggestIn) -> SuggestOut:
    return suggest(body)


@app.post("/ai/recipes/revise", response_model=ReviseOut)
def revise_endpoint(body: ReviseIn) -> ReviseOut:
    if body.diet in ("", "none"):
        raise HTTPException(status_code=400, detail="Bir beslenme hedefi seçin")
    return revise(body)


@app.post("/ai/recipes/chat", response_model=RecipeChatOut)
def chat_endpoint(body: RecipeChatIn) -> RecipeChatOut:
    return ask_recipe_chef(body)