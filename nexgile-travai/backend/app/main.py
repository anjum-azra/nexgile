from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, SessionLocal, engine
from .routers import (
    analytics_router,
    auth_router,
    bookings_router,
    marketplace_router,
    properties_router,
)
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-Powered Travel & Hospitality Management Portal MVP",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(properties_router.router)
app.include_router(bookings_router.router)
app.include_router(analytics_router.router)
app.include_router(marketplace_router.router)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "ai_mode": "Gemini" if settings.GEMINI_API_KEY else "Rule-based Demo Fallback",
    }


@app.get("/", tags=["System"])
def root():
    return {
        "message": "Nexgile-TravAI API is running",
        "docs": "/docs",
        "health": "/health",
    }
