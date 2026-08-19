"""
Project Management Routes
"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
import os
import shutil
from pathlib import Path
import cv2
from datetime import datetime
import uuid

from ..database import get_db
from ..models import Project, User, ProjectFrame, Annotation
from ..schemas import (
    ProjectCreate, ProjectResponse, ProjectUpdate,
    FrameResponse
)
from ..auth import get_current_user

router = APIRouter()
UPLOAD_DIR = Path("uploads/videos")


@router.post("/", response_model=ProjectResponse)
async def create_project(
    project_data: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria um novo projeto."""
    
    new_project = Project(
        name=project_data.name,
        description=project_data.description,
        owner_id=current_user.id,
        config=project_data.config or {}
    )
    
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    
    project_response = ProjectResponse.model_validate(new_project)
    project_response.annotation_count = 0
    project_response.frame_count = 0
    
    return project_response


@router.post("/{project_id}/upload-video/")
async def upload_video(
    project_id: str,
    video: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload de vídeo para um projeto (SEM LIMITE DE TAMANHO)."""
    
    # Verificar projeto
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == current_user.id
    ).first()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    # Criar diretório do projeto
    project_dir = UPLOAD_DIR / project_id
    project_dir.mkdir(parents=True, exist_ok=True)
    
    # Salvar vídeo com nome único
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_filename = f"{timestamp}_{video.filename}"
    video_path = project_dir / safe_filename
    
    # Salvar o arquivo (sem limite de tamanho)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    
    # Atualizar o projeto
    project.video_path = str(video_path)
    db.commit()
    
    return {
        "video_path": str(video_path),
        "filename": video.filename,
        "project_id": project_id,
        "size": video_path.stat().st_size,
        "message": "Video uploaded successfully"
    }


@router.get("/", response_model=List[ProjectResponse])
async def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100
):
    """Lista projetos do usuário atual."""
    
    projects = db.query(Project).filter(
        Project.owner_id == current_user.id
    ).offset(skip).limit(limit).all()
    
    result = []
    for project in projects:
        proj = ProjectResponse.model_validate(project)
        proj.annotation_count = db.query(Annotation).filter(
            Annotation.project_id == project.id
        ).count()
        proj.frame_count = db.query(ProjectFrame).filter(
            ProjectFrame.project_id == project.id
        ).count()
        result.append(proj)
    
    return result


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém detalhes de um projeto."""
    
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == current_user.id
    ).first()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    response = ProjectResponse.model_validate(project)
    response.annotation_count = db.query(Annotation).filter(
        Annotation.project_id == project_id
    ).count()
    response.frame_count = db.query(ProjectFrame).filter(
        ProjectFrame.project_id == project_id
    ).count()
    
    return response


@router.get("/{project_id}/frames/", response_model=List[FrameResponse])
async def get_project_frames(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100
):
    """Lista frames de um projeto."""
    
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == current_user.id
    ).first()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    frames = db.query(ProjectFrame).filter(
        ProjectFrame.project_id == project_id
    ).offset(skip).limit(limit).all()
    
    return frames


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    project_update: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Atualiza um projeto."""
    
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == current_user.id
    ).first()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    if project_update.name is not None:
        project.name = project_update.name
    if project_update.description is not None:
        project.description = project_update.description
    if project_update.status is not None:
        project.status = project_update.status
    if project_update.config is not None:
        project.config = {**project.config, **project_update.config}
    
    db.commit()
    db.refresh(project)
    
    return project


@router.delete("/{project_id}")
async def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deleta um projeto."""
    
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == current_user.id
    ).first()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    # Deletar arquivos
    if project.video_path and os.path.exists(project.video_path):
        os.remove(project.video_path)
    
    # Deletar frames
    for frame in project.frames:
        if frame.frame_path and os.path.exists(frame.frame_path):
            os.remove(frame.frame_path)
    
    db.delete(project)
    db.commit()
    
    return {"message": "Project deleted successfully"}