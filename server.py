"""FastAPI application entrypoint for HR Attrition Insight Generator."""
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend import database, routes

ROOT = Path(__file__).resolve().parent
FRONTEND_DIST = ROOT / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.init_db()
    routes.ensure_demo_user()
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="HR Attrition Insight Generator API",
        version="2.0.0",
        lifespan=lifespan,
    )

    cors_env = os.getenv("CORS_ORIGINS", "")
    extra_origins = [o.strip() for o in cors_env.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:8000",
            "http://127.0.0.1:8000",
            *extra_origins,
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(routes.router)

    if FRONTEND_DIST.exists():
        assets_dir = FRONTEND_DIST / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            dist_root = FRONTEND_DIST.resolve()
            if full_path:
                target = (FRONTEND_DIST / full_path).resolve()
                if target.is_relative_to(dist_root) and target.is_file():
                    return FileResponse(str(target))
            return FileResponse(str(FRONTEND_DIST / "index.html"))

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    default_host = "0.0.0.0" if os.getenv("PORT") else "127.0.0.1"
    host = os.getenv("HOST", default_host)
    uvicorn.run("server:app", host=host, port=port, reload=False)
