"""Giriş ve beni hatırla. Üretim kimlik sağlayıcısı bu iskeletin dışındadır."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import AuthOut, LoginIn, RememberIn, UserOut, UserUpdate
from services.auth import clear_token, issue_token, verify_password
from routers.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _auth_out(user: User, token: str, expires) -> AuthOut:
    return AuthOut(
        token=token,
        expires_at=expires,
        remember_me=user.remember_me,
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=AuthOut)
def login(body: LoginIn, db: Session = Depends(get_db)) -> AuthOut:
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).one_or_none()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="E-posta veya parola hatalı")
    token, expires = issue_token(user, body.remember_me)
    db.commit()
    db.refresh(user)
    return _auth_out(user, token, expires)


@router.post("/remember", response_model=AuthOut)
def remember(
    body: RememberIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuthOut:
    token, expires = issue_token(user, body.remember_me)
    db.commit()
    db.refresh(user)
    return _auth_out(user, token, expires)


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    clear_token(user)
    db.commit()
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(
    body: UserUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Ad boş olamaz")
        user.name = name
    if body.default_diet is not None:
        user.default_diet = body.default_diet.value
    db.commit()
    db.refresh(user)
    return user
