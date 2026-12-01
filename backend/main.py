"""Akıllı Mutfak API. Telefondan gelen kalıcı işlemler buradadır."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import SessionLocal, engine
from models import Base
from routers import auth, pantry, recipes, shopping
from seed import seed
from settings import CORS_ORIGINS


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed(db)
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Akıllı Mutfak API", version="0.1.0", lifespan=lifespan)

origins = ["*"] if CORS_ORIGINS.strip() == "*" else [item.strip() for item in CORS_ORIGINS.split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(pantry.router)
app.include_router(recipes.router)
app.include_router(shopping.router)


@app.get("/")
def root() -> dict:
    return {"service": "Akıllı Mutfak API", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health() -> dict:
    return {"ok": True}
