from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models import Project, Annotation, User, ProjectFrame
from ..schemas import AnnotationResponse, AnnotationCreate
from ..auth import get_current_user
import uuid

router = APIRouter()

@router.get("/project/{project_id}", response_model=List[AnnotationResponse])
async def get_annotations_by_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lista todas as anotações de um projeto."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    annotations = db.query(Annotation).filter(Annotation.project_id == project_id).all()
    return annotations

@router.post("/", response_model=AnnotationResponse)
async def create_annotation(
    annotation_data: AnnotationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Cria uma nova anotação."""
    
    project = db.query(Project).filter(Project.id == annotation_data.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    frame = db.query(ProjectFrame).filter(
        ProjectFrame.project_id == annotation_data.project_id,
        ProjectFrame.frame_number == annotation_data.frame_number
    ).first()
    
    if not frame:
        frame = ProjectFrame(
            id=str(uuid.uuid4()),
            project_id=annotation_data.project_id,
            frame_number=annotation_data.frame_number,
            width=1920,
            height=1080,
            timestamp="00:00:00"
        )
        db.add(frame)
        db.flush()
    
    new_annotation = Annotation(
        id=str(uuid.uuid4()),
        project_id=annotation_data.project_id,
        frame_id=frame.id,
        user_id=current_user.id,
        class_name=annotation_data.class_name,
        confidence=annotation_data.confidence,
        annotation_type=annotation_data.annotation_type,
        x1=annotation_data.x1,
        y1=annotation_data.y1,
        x2=annotation_data.x2,
        y2=annotation_data.y2,
        track_id=annotation_data.track_id,
        source=annotation_data.source,
        extra_data=annotation_data.metadata
    )
    
    db.add(new_annotation)
    db.commit()
    db.refresh(new_annotation)
    
    return new_annotation

@router.delete("/{annotation_id}")
async def delete_annotation(
    annotation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deleta uma anotação."""
    annotation = db.query(Annotation).filter(Annotation.id == annotation_id).first()
    if not annotation:
        raise HTTPException(status_code=404, detail="Annotation not found")
    
    project = db.query(Project).filter(Project.id == annotation.project_id).first()
    if project.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    db.delete(annotation)
    db.commit()
    
    return {"message": "Annotation deleted"}