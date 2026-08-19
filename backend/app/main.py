"""
iSEA Online - FastAPI Backend
"""

from fastapi import FastAPI, HTTPException, Depends, Header, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, Response
from contextlib import asynccontextmanager
from pathlib import Path
from sqlalchemy.orm import Session
from typing import Optional, List
import os
import re

from .database import engine, Base, get_db
from .routers import users, projects, annotations, models, detection, seafloor, sam2
from .auth import get_current_user, decode_token
from .models import User, Project

# Criar diretorios
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)
(UPLOAD_DIR / "videos").mkdir(exist_ok=True)
(UPLOAD_DIR / "models").mkdir(exist_ok=True)
(UPLOAD_DIR / "exports").mkdir(exist_ok=True)

# CORS origins do .env
def get_cors_origins() -> List[str]:
    origins_str = os.getenv("CORS_ORIGINS", "http://localhost:3000")
    return [origin.strip() for origin in origins_str.split(",")]

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    print("✅ Database initialized")

    try:
        from .routers.models import get_global_model_classes
        classes = get_global_model_classes()
        print(f"✅ Modelo global carregado: {len(classes)} classes")
    except Exception as e:
        print(f"⚠️ Erro ao carregar modelo global: {e}")

    yield
    print("🔄 Shutting down...")

# ========== CRIAR O APP ==========
app = FastAPI(
    title="iSEA Online API",
    version="1.0.0",
    lifespan=lifespan,
)

# ========== CONFIGURAR CORS ==========
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========== ADICIONAR ROUTERS ==========
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(projects.router, prefix="/api/projects", tags=["Projects"])
app.include_router(annotations.router, prefix="/api/annotations", tags=["Annotations"])
app.include_router(models.router, prefix="/api/models", tags=["Models"])
app.include_router(detection.router, prefix="/api/detection", tags=["Detection"])
app.include_router(seafloor.router, prefix="/api/seafloor", tags=["Seafloor"])
app.include_router(sam2.router, prefix="/api/sam2", tags=["SAM 2"])

# ========== ROTA DE STREAMING COM CORS ==========
@app.get("/projects/{project_id}/stream")
async def stream_video(
    project_id: str,
    token: Optional[str] = None,
    authorization: Optional[str] = Header(None),
    range: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """Streaming de video com suporte a Range Requests e CORS."""

    user = None
    token_value = None

    if authorization and authorization.startswith("Bearer "):
        token_value = authorization.replace("Bearer ", "")
    elif token:
        token_value = token

    if token_value:
        payload = decode_token(token_value)
        if payload:
            user_id = payload.get("sub")
            if user_id:
                user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required"
        )

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == user.id
    ).first()

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    if not project.video_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video not found"
        )

    video_path = Path(project.video_path)
    if not video_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video file not found"
        )

    # Detectar tipo de midia
    ext = video_path.suffix.lower()
    media_types = {
        '.mp4': 'video/mp4',
        '.m4v': 'video/x-m4v',
        '.mov': 'video/quicktime',
        '.avi': 'video/x-msvideo',
        '.webm': 'video/webm',
        '.mkv': 'video/x-matroska',
    }
    media_type = media_types.get(ext, 'video/mp4')

    file_size = video_path.stat().st_size
    CHUNK_SIZE = 8 * 1024 * 1024  # 8MB

    # Headers com CORS
    headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=86400",
        "Content-Disposition": f"inline; filename={video_path.name}",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS, HEAD",
        "Access-Control-Allow-Headers": "Range, Authorization, Content-Type, Origin, Accept",
        "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    }

    if range:
        range_match = re.search(r'bytes=(\d+)-(\d*)', range)
        if range_match:
            start = int(range_match.group(1))
            end_str = range_match.group(2)
            end = int(end_str) if end_str else file_size - 1

            if start >= file_size:
                raise HTTPException(status_code=416, detail="Range not satisfiable")
            if end >= file_size:
                end = file_size - 1

            length = end - start + 1

            def iterfile_range():
                with open(video_path, "rb") as f:
                    f.seek(start)
                    remaining = length
                    while remaining > 0:
                        chunk = f.read(min(CHUNK_SIZE, remaining))
                        if not chunk:
                            break
                        remaining -= len(chunk)
                        yield chunk

            headers["Content-Range"] = f"bytes {start}-{end}/{file_size}"
            headers["Content-Length"] = str(length)

            return StreamingResponse(
                iterfile_range(),
                status_code=206,
                media_type=media_type,
                headers=headers
            )

    def iterfile_full():
        with open(video_path, "rb") as f:
            while True:
                chunk = f.read(CHUNK_SIZE)
                if not chunk:
                    break
                yield chunk

    headers["Content-Length"] = str(file_size)
    return StreamingResponse(
        iterfile_full(),
        media_type=media_type,
        headers=headers
    )

@app.options("/projects/{project_id}/stream")
async def stream_video_options(project_id: str):
    """Preflight request para CORS."""
    return Response(
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS, HEAD",
            "Access-Control-Allow-Headers": "Range, Authorization, Content-Type, Origin, Accept",
            "Access-Control-Max-Age": "86400",
        }
    )

@app.get("/")
async def root():
    return {"name": "iSEA Online API", "status": "online"}

@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        limit_max_requests=1000,
        limit_concurrency=100,
        timeout_keep_alive=600,
        timeout_graceful_shutdown=60,
    )