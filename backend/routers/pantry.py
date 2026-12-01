"""Dolap yazma uçları. Ayrıştırma kaydetmez; onay ayrıca gelir."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from database import get_db
from models import PantryItem, User
from schemas import (
    BulkConfirmIn,
    BulkConfirmOut,
    FreezeOut,
    OnboardingOut,
    PantryItemOut,
    PantryListOut,
    ParseIn,
    ParseOut,
    ParseSource,
)
from services import ai_client
from services.names import normalize_name
from services.pantry import add_onboarding_basket, add_parsed_item, freeze_item, refresh_status
from routers.deps import get_current_user

router = APIRouter(prefix="/pantry", tags=["pantry"])

_ORDER = {"urgent": 0, "expiring_soon": 1, "fresh": 2}


def _own_item(db: Session, user: User, item_id: int) -> PantryItem:
    item = db.get(PantryItem, item_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(status_code=404, detail="Ürün bulunamadı")
    return item


@router.get("", response_model=PantryListOut)
def list_pantry(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> PantryListOut:
    rows = db.query(PantryItem).filter(PantryItem.user_id == user.id).all()
    for row in rows:
        refresh_status(row)
    db.commit()
    rows.sort(key=lambda row: (_ORDER.get(row.freshness_status, 9), row.estimated_fresh_until, normalize_name(row.name)))
    return PantryListOut(items=[PantryItemOut.model_validate(row) for row in rows])


@router.post("/onboarding-basket", response_model=OnboardingOut)
def onboarding(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> OnboardingOut:
    created, skipped = add_onboarding_basket(db, user)
    db.commit()
    for row in created:
        db.refresh(row)
    return OnboardingOut(created=[PantryItemOut.model_validate(row) for row in created], skipped=skipped)


@router.post("/parse", response_model=ParseOut)
def parse_text(body: ParseIn, _: User = Depends(get_current_user)) -> ParseOut:
    return ai_client.parse_items(body.text, body.source)


@router.post("/voice", response_model=ParseOut)
async def parse_voice(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
) -> ParseOut:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Ses kaydı boş")
    transcript = ai_client.transcribe(file.filename or "voice.m4a", content, file.content_type or "audio/m4a")
    parsed = ai_client.parse_items(transcript, ParseSource.voice)
    return parsed.model_copy(update={"source": ParseSource.voice, "transcript": transcript})


@router.post("/receipt", response_model=ParseOut)
async def parse_receipt(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user),
) -> ParseOut:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Fiş fotoğrafı boş")
    transcript = ai_client.ocr_image(file.filename or "fis.jpg", content, file.content_type or "image/jpeg")
    parsed = ai_client.parse_items(transcript, ParseSource.receipt)
    return parsed.model_copy(update={"source": ParseSource.receipt, "transcript": transcript})


@router.post("/bulk-confirm", response_model=BulkConfirmOut)
def bulk_confirm(
    body: BulkConfirmIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BulkConfirmOut:
    created = [add_parsed_item(db, user, item) for item in body.items if item.is_food]
    if not created:
        raise HTTPException(status_code=400, detail="Kaydedilecek gıda kalemi yok")
    db.commit()
    for row in created:
        db.refresh(row)
    return BulkConfirmOut(created=[PantryItemOut.model_validate(row) for row in created])


@router.patch("/{item_id}/freeze", response_model=FreezeOut)
def freeze(
    item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FreezeOut:
    item = _own_item(db, user, item_id)
    already = freeze_item(item)
    db.commit()
    db.refresh(item)
    return FreezeOut(item=PantryItemOut.model_validate(item), already_frozen=already)
