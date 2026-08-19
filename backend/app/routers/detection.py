"""
Detection Routes - YOLO Object Detection
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
import base64
import cv2
import numpy as np
from pathlib import Path
import torch

from ..database import get_db
from ..models import User, UserModel
from ..auth import get_current_user
from pydantic import BaseModel

router = APIRouter()

# ============== Schemas ==============
class DetectionRequest(BaseModel):
    image: str
    project_id: Optional[str] = None
    confidence: Optional[float] = 0.5
    iou: Optional[float] = 0.45
    frame_number: Optional[int] = 0


class DetectionResult(BaseModel):
    x1: int
    y1: int
    x2: int
    y2: int
    class_name: str
    confidence: float
    class_id: int


class DetectionResponse(BaseModel):
    detections: List[DetectionResult]
    total: int


# Cache de modelos
_model_cache = {}

def get_user_model_path(user_id: str, db: Session) -> Optional[str]:
    """Obtém o caminho do modelo ativo do usuário."""
    active_model = db.query(UserModel).filter(
        UserModel.user_id == user_id,
        UserModel.is_active == True
    ).first()
    
    if active_model and Path(active_model.file_path).exists():
        return active_model.file_path
    
    # Fallback: modelo padrão
    default_paths = [
        Path("uploads/models/corais.pt"),
        Path("models/corais.pt"),
        Path("../models/corais.pt"),
    ]
    for path in default_paths:
        if path.exists():
            return str(path)
    
    return None


def load_model(model_path: str):
    """Carrega modelo YOLO com cache."""
    if model_path in _model_cache:
        return _model_cache[model_path]
    
    try:
        from ultralytics import YOLO
        model = YOLO(model_path)
        _model_cache[model_path] = model
        print(f"✅ Modelo carregado: {model_path}")
        print(f"   Classes: {list(model.names.values())}")
        return model
    except Exception as e:
        print(f"❌ Erro ao carregar modelo: {e}")
        raise


@router.post("/detect", response_model=DetectionResponse)
async def detect_objects(
    request: DetectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Detecta objetos em uma imagem usando YOLO."""
    
    print(f"🔍 Detecção solicitada para projeto: {request.project_id}")
    
    # Carregar modelo do usuário
    model_path = get_user_model_path(current_user.id, db)
    if not model_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No model found. Please upload a model."
        )
    
    print(f"📁 Modelo: {model_path}")
    
    try:
        # Decodificar imagem
        if ',' in request.image:
            image_data = request.image.split(',')[1]
        else:
            image_data = request.image
            
        np_arr = np.frombuffer(base64.b64decode(image_data), np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid image data"
            )
        
        print(f"📐 Imagem: {img.shape}")
        
        # Carregar e executar modelo
        model = load_model(model_path)
        device = 'cuda' if torch.cuda.is_available() else 'cpu'
        print(f"💻 Dispositivo: {device}")
        
        results = model(
            img, 
            conf=request.confidence or 0.5,
            iou=request.iou or 0.45,
            device=device,
            verbose=False
        )
        
        detections = []
        if results and len(results) > 0 and results[0].boxes:
            for box in results[0].boxes:
                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                cls_id = int(box.cls[0])
                conf = float(box.conf[0])
                label = model.names[cls_id] if cls_id in model.names else f"class_{cls_id}"
                
                detections.append(DetectionResult(
                    x1=x1, y1=y1, x2=x2, y2=y2,
                    class_name=label,
                    confidence=conf,
                    class_id=cls_id
                ))
        
        print(f"✅ {len(detections)} objetos detectados")
        
        return DetectionResponse(
            detections=detections,
            total=len(detections)
        )
        
    except Exception as e:
        print(f"❌ Erro na detecção: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Detection error: {str(e)}"
        )