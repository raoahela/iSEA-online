"""
Model Management Routes - VERSÃO GLOBAL
"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from pathlib import Path
import shutil
import os
import uuid
from datetime import datetime

from ..database import get_db
from ..models import User, UserModel
from ..schemas import ModelResponse, ModelCreate, ModelUpdate
from ..auth import get_current_user

router = APIRouter()
MODELS_DIR = Path("uploads/models")

# Criar diretório se não existir
MODELS_DIR.mkdir(parents=True, exist_ok=True)

# ========== MODELO GLOBAL ==========
# Cache global do modelo para não precisar recarregar toda vez
_GLOBAL_MODEL_CLASSES = None
_GLOBAL_MODEL_PATH = None


def get_global_model_classes():
    """Retorna as classes do modelo global (cacheado)."""
    global _GLOBAL_MODEL_CLASSES, _GLOBAL_MODEL_PATH
    
    # Se já temos em cache, retorna
    if _GLOBAL_MODEL_CLASSES is not None:
        return _GLOBAL_MODEL_CLASSES
    
    # Procurar o modelo em várias localizações
    possible_paths = [
        Path("uploads/models/corais.pt"),
        Path("models/corais.pt"),
        Path("../iSEA/models/corais.pt"),
        Path("C:/Users/rneveslopes/Desktop/Backup/iSEA/models/corais.pt"),
    ]
    
    for path in possible_paths:
        if path.exists():
            try:
                from ultralytics import YOLO
                model = YOLO(str(path))
                classes = list(model.names.values())
                _GLOBAL_MODEL_CLASSES = classes
                _GLOBAL_MODEL_PATH = str(path)
                print(f"✅ Modelo global carregado: {path.name} ({len(classes)} classes)")
                return classes
            except Exception as e:
                print(f"⚠️ Erro ao carregar modelo de {path}: {e}")
    
    # Fallback: classes padrão
    print("⚠️ Nenhum modelo encontrado, usando fallback")
    _GLOBAL_MODEL_CLASSES = [
        "Peixe", "Ouriço", "Estrela", "Anêmona", "Alga",
        "Esponja", "Craca", "Coral", "Molusco", "Crustáceo",
        "Coral_Fragmento", "Sedimento", "Recife_Coral"
    ]
    return _GLOBAL_MODEL_CLASSES


@router.get("/classes")
async def get_model_classes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retorna as classes do modelo GLOBAL (mesmo para todos os usuários)."""
    classes = get_global_model_classes()
    return {"classes": classes}


@router.post("/load")
async def load_model(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Carrega um modelo YOLO (GLOBAL - todos os usuários veem as mesmas classes)."""
    global _GLOBAL_MODEL_CLASSES, _GLOBAL_MODEL_PATH
    
    # Verificar extensão
    if not file.filename.endswith(('.pt', '.onnx', '.engine')):
        raise HTTPException(
            status_code=400,
            detail="Invalid model format. Use .pt, .onnx, or .engine"
        )
    
    # Salvar arquivo
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_name = "".join(c for c in file.filename if c.isalnum() or c in "._-")
    filename = f"{safe_name}_{timestamp}"
    file_path = MODELS_DIR / filename
    
    with open(file_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    
    # Tentar carregar modelo para obter classes
    try:
        from ultralytics import YOLO
        model = YOLO(str(file_path))
        classes = list(model.names.values())
        
        # Atualizar cache global
        _GLOBAL_MODEL_CLASSES = classes
        _GLOBAL_MODEL_PATH = str(file_path)
        
        return {
            "message": "Modelo carregado com sucesso!",
            "classes": classes,
            "count": len(classes)
        }
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Erro ao carregar modelo: {str(e)}"
        )


@router.post("/load-default")
async def load_default_model():
    """Carrega o modelo corais.pt do disco (GLOBAL)."""
    global _GLOBAL_MODEL_CLASSES, _GLOBAL_MODEL_PATH
    
    possible_paths = [
        Path("uploads/models/corais.pt"),
        Path("models/corais.pt"),
        Path("../iSEA/models/corais.pt"),
        Path("C:/Users/rneveslopes/Desktop/Backup/iSEA/models/corais.pt"),
    ]
    
    for path in possible_paths:
        if path.exists():
            try:
                from ultralytics import YOLO
                model = YOLO(str(path))
                classes = list(model.names.values())
                _GLOBAL_MODEL_CLASSES = classes
                _GLOBAL_MODEL_PATH = str(path)
                return {
                    "message": f"Modelo carregado de {path}",
                    "classes": classes,
                    "count": len(classes)
                }
            except Exception as e:
                print(f"Erro ao carregar {path}: {e}")
    
    raise HTTPException(
        status_code=404,
        detail="Nenhum modelo encontrado"
    )


@router.get("/", response_model=List[ModelResponse])
async def list_models(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100
):
    """Lista todos os modelos do usuário."""
    
    models = db.query(UserModel).filter(
        UserModel.user_id == current_user.id
    ).offset(skip).limit(limit).all()
    
    return models


@router.get("/{model_id}", response_model=ModelResponse)
async def get_model(
    model_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Obtém detalhes de um modelo."""
    
    model = db.query(UserModel).filter(
        UserModel.id == model_id,
        UserModel.user_id == current_user.id
    ).first()
    
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model not found"
        )
    
    return model


@router.post("/{model_id}/activate")
async def activate_model(
    model_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Ativa um modelo específico."""
    
    model = db.query(UserModel).filter(
        UserModel.id == model_id,
        UserModel.user_id == current_user.id
    ).first()
    
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model not found"
        )
    
    # Desativar todos os modelos do usuário
    db.query(UserModel).filter(
        UserModel.user_id == current_user.id
    ).update({"is_active": False})
    
    # Ativar o modelo selecionado
    model.is_active = True
    db.commit()
    
    return {"message": "Model activated successfully"}


@router.delete("/{model_id}")
async def delete_model(
    model_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deleta um modelo."""
    
    model = db.query(UserModel).filter(
        UserModel.id == model_id,
        UserModel.user_id == current_user.id
    ).first()
    
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model not found"
        )
    
    # Deletar arquivo físico
    if model.file_path and Path(model.file_path).exists():
        try:
            Path(model.file_path).unlink()
        except:
            pass
    
    db.delete(model)
    db.commit()
    
    return {"message": "Model deleted successfully"}