from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.documents import router as documents_router
from app.api.evaluation import router as evaluation_router
from app.api.rag import router as rag_router
from app.core.config import get_settings
from app.models.database import init_db
from app.models import entities  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


settings = get_settings()

app = FastAPI(title=settings.app_name, lifespan=lifespan)

allowed_origins = [origin.strip().rstrip("/") for origin in settings.cors_allowed_origins.split(",") if origin.strip()]
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok", "environment": settings.app_env}


STATIC_DIR = Path(__file__).parent / "static"
STATIC_INDEX = STATIC_DIR / "index.html"

if (STATIC_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/", include_in_schema=False, response_model=None)
def home() -> FileResponse | JSONResponse:
    if not STATIC_INDEX.is_file():
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Frontend build not found. Run `npm install && npm run build` in frontend/."
            },
        )
    return FileResponse(STATIC_INDEX)


@app.get("/monitoring", include_in_schema=False, response_model=None)
def monitoring_page() -> FileResponse | JSONResponse:
    if not STATIC_INDEX.is_file():
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Frontend build not found. Run `npm install && npm run build` in frontend/."
            },
        )
    return FileResponse(STATIC_INDEX)


@app.get("/favicon.svg", include_in_schema=False, response_model=None)
def favicon() -> FileResponse | JSONResponse:
    favicon_path = STATIC_DIR / "favicon.svg"
    if not favicon_path.is_file():
        return JSONResponse(status_code=404, content={"detail": "Favicon not found."})
    return FileResponse(favicon_path, media_type="image/svg+xml")


app.include_router(documents_router)
app.include_router(rag_router)
app.include_router(evaluation_router)
