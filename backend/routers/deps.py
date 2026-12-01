"""Token varsa onu, yoksa demo kullanıcıyı çözümler."""

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User
from services.auth import user_from_token


def get_current_user(
    authorization: str | None = Header(default=None),
    x_user_id: int | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if authorization:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise HTTPException(status_code=401, detail="Oturum başlığı hatalı")
        user = user_from_token(db, token.strip())
        if user is None:
            raise HTTPException(status_code=401, detail="Oturum geçersiz veya süresi dolmuş")
        return user

    user = db.get(User, x_user_id or 1)
    if user is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    return user
