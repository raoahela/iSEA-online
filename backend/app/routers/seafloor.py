"""
Seafloor Classification Routes
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional
import base64
import cv2
import numpy as np
from pathlib import Path

from ..database import get_db
from ..models import User
from ..auth import get_current_user

router = APIRouter()

# Importar o SeafloorClassifier com fallback
try:
    from ..seafloor_classifier import SeafloorClassifier
    HAS_SEAFLOOR = True
except ImportError:
    HAS_SEAFLOOR = False
    SeafloorClassifier = None


@router.post("/classify")
async def classify_seafloor(
    request: dict,
    current_user: User = Depends(get_current_user)
):
    """Classifica o fundo marinho (S, F, R)."""
    
    if not HAS_SEAFLOOR:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Seafloor classifier not available"
        )
    
    try:
        # Decodificar imagem
        image_data = request.get('image', '')
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        np_arr = np.frombuffer(base64.b64decode(image_data), np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid image data"
            )
        
        # Carregar classificador
        classifier = SeafloorClassifier(
            normalize_colors=False,
            fast_mode=True,
            language="pt"
        )
        
        # Carregar modelo treinado
        model_path = Path("seafloor_training_data/seafloor_model.pt")
        if model_path.exists():
            try:
                classifier.load_model(str(model_path))
            except Exception as e:
                print(f"⚠️ Erro ao carregar modelo: {e}")
        
        # Classificar
        result = classifier.predict_single_frame(img)
        
        return {
            "class_name": result["class_name"],
            "confidence": result["confidence"],
            "color": result.get("color", "#1976d2"),
            "shortcut": result.get("shortcut", ""),
            "internal_name": result.get("internal_name", result["class_name"]),
            "class_id": result.get("class_id", 0)
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Classification error: {str(e)}"
        )


@router.post("/train")
async def train_seafloor(
    request: dict,
    current_user: User = Depends(get_current_user)
):
    """Treina o classificador de fundo marinho."""
    
    if not HAS_SEAFLOOR:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Seafloor classifier not available"
        )
    
    try:
        data_dir = request.get('data_dir', 'seafloor_training_data')
        
        classifier = SeafloorClassifier(
            normalize_colors=False,
            fast_mode=True,
            language="pt"
        )
        
        results = classifier.train_from_collected_data(
            data_dir=data_dir,
            min_samples_per_class=5
        )
        
        return {
            "success": True,
            "message": "Model trained successfully",
            "classes": results["class_names"],
            "samples": results["n_samples"],
            "model_path": results["model_path"]
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Training error: {str(e)}"
        )