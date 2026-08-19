"""
SAM 2 Segmentation Routes
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pathlib import Path
import base64
import cv2
import numpy as np

from ..auth import get_current_user
from ..models import User

router = APIRouter()

# Cache de modelos SAM
_sam_model_cache = None


def get_sam_model():
    """Carrega o modelo SAM com cache."""
    global _sam_model_cache
    
    if _sam_model_cache is not None:
        return _sam_model_cache
    
    try:
        from ultralytics import SAM
        
        model_paths = [
            Path("models/sam2.1_b.pt"),
            Path("uploads/models/sam2.1_b.pt"),
        ]
        
        for path in model_paths:
            if path.exists():
                model = SAM(str(path))
                _sam_model_cache = model
                return model
        
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="SAM model not found. Please upload sam2.1_b.pt"
        )
    except ImportError:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="SAM 2 not available. Please install ultralytics with SAM support."
        )


@router.post("/segment")
async def segment_with_sam(
    request: dict,
    current_user: User = Depends(get_current_user)
):
    """Segmenta objeto usando SAM 2 com prompts."""
    
    try:
        # Decodificar imagem
        image_data = request.get('image', '')
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        np_arr = np.frombuffer(base64.b64decode(image_data), np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if frame is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid image data"
            )
        
        # Obter prompts
        prompts = request.get('prompts', [])
        prompt_type = request.get('prompt_type', 'points')
        frame_num = request.get('frame_number', 0)
        
        if not prompts:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No prompts provided"
            )
        
        # Carregar modelo SAM
        model = get_sam_model()
        
        # Configurar dispositivo
        try:
            import torch
            device = 'cuda' if torch.cuda.is_available() else 'cpu'
        except:
            device = 'cpu'
        
        # Executar SAM
        kwargs = {}
        if prompt_type == 'points':
            # Formatar pontos para o SAM
            points = [[float(p[0]), float(p[1])] for p in prompts]
            kwargs = {
                'points': points,
                'labels': [1] * len(points)
            }
        elif prompt_type == 'bbox':
            kwargs = {
                'bboxes': [prompts]
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported prompt type: {prompt_type}"
            )
        
        results = model.predict(
            source=frame,
            device=device,
            verbose=False,
            **kwargs
        )
        
        # Processar máscaras
        masks = []
        if results and len(results) > 0 and hasattr(results[0], 'masks') and results[0].masks is not None:
            for mask in results[0].masks.data:
                mask_np = mask.cpu().numpy()
                # Converter para binário
                mask_binary = (mask_np > 0.5).astype(np.uint8)
                # Converter para lista para serialização JSON
                masks.append(mask_binary.tolist())
        
        return {
            'segmentation': masks[0] if masks else None,
            'all_masks': masks,
            'prompts': prompts,
            'prompt_type': prompt_type,
            'frame_number': frame_num,
            'success': len(masks) > 0
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"SAM error: {str(e)}"
        )