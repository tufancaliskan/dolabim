"""Parola ve beni hatırla tokenı. Ham token veritabanına yazılmaz."""

import hashlib
import secrets
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from models import User

_REMEMBER_DAYS = 30
_SESSION_HOURS = 12


def _utcnow() -> datetime:
    return datetime.utcnow()


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(8)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    salt, _, digest = stored.partition("$")
    if not digest:
        return False
    candidate = hash_password(password, salt)
    return secrets.compare_digest(candidate, stored)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_token(user: User, remember_me: bool) -> tuple[str, datetime]:
    token = secrets.token_urlsafe(32)
    expires = _utcnow() + (timedelta(days=_REMEMBER_DAYS) if remember_me else timedelta(hours=_SESSION_HOURS))
    user.remember_token_hash = hash_token(token)
    user.remember_token_expires_at = expires
    user.remember_me = remember_me
    return token, expires


def clear_token(user: User) -> None:
    user.remember_token_hash = None
    user.remember_token_expires_at = None
    user.remember_me = False


def user_from_token(db: Session, token: str) -> User | None:
    user = db.query(User).filter(User.remember_token_hash == hash_token(token)).one_or_none()
    if user is None or user.remember_token_expires_at is None:
        return None
    if user.remember_token_expires_at < _utcnow():
        return None
    return user
