"""
Pydantic Schemas
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


# ============== User Schemas ==============
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: Optional[str] = None


class UserCreate(UserBase):
    password: str = Field(..., min_length=4)


class UserLogin(BaseModel):
    username: str
    password: str


class UserResponse(UserBase):
    id: str
    is_active: bool
    is_admin: bool
    created_at: datetime
    last_login: Optional[datetime] = None

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=4)


class Token(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    user: UserResponse


# ============== Project Schemas ==============
class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    config: Optional[Dict[str, Any]] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    video_path: Optional[str]
    status: str
    owner_id: str
    created_at: datetime
    updated_at: Optional[datetime]
    config: Optional[Dict[str, Any]]
    annotation_count: Optional[int] = 0
    frame_count: Optional[int] = 0

    class Config:
        from_attributes = True


# ============== Frame Schemas ==============
class FrameResponse(BaseModel):
    id: str
    frame_number: int
    width: Optional[int]
    height: Optional[int]
    timestamp: Optional[str]
    processed: bool

    class Config:
        from_attributes = True


# ============== Annotation Schemas ==============
class AnnotationCreate(BaseModel):
    project_id: str
    frame_number: int
    class_name: str
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: Optional[float] = 1.0
    annotation_type: Optional[str] = "bbox"
    track_id: Optional[str] = None
    source: Optional[str] = "manual"
    metadata: Optional[Dict[str, Any]] = None


class AnnotationResponse(BaseModel):
    id: str
    project_id: str
    frame_id: str
    frame_number: int
    class_name: str
    confidence: float
    annotation_type: str
    x1: float
    y1: float
    x2: float
    y2: float
    track_id: Optional[str]
    source: str
    created_at: datetime
    user_id: str

    class Config:
        from_attributes = True


class AnnotationUpdate(BaseModel):
    class_name: Optional[str] = None
    x1: Optional[float] = None
    y1: Optional[float] = None
    x2: Optional[float] = None
    y2: Optional[float] = None
    confidence: Optional[float] = None


# ============== Export Schemas ==============
class ExportRequest(BaseModel):
    project_id: str
    format: str = "biigle_json"


class ExportResponse(BaseModel):
    file_path: str
    annotation_count: int
    format: str
    download_url: str


class AnnotationCreate(BaseModel):
    project_id: str
    frame_number: int
    class_name: str
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: Optional[float] = 1.0
    annotation_type: Optional[str] = "bbox"
    track_id: Optional[str] = None
    source: Optional[str] = "manual"
    metadata: Optional[Dict[str, Any]] = None  # Mantém no schema

class AnnotationResponse(BaseModel):
    id: str
    project_id: str
    frame_id: str
    class_name: str
    confidence: float
    annotation_type: str
    x1: float
    y1: float
    x2: float
    y2: float
    track_id: Optional[str]
    source: str
    created_at: datetime
    user_id: str
    extra_data: Optional[Dict[str, Any]] = None  # Mudado para extra_data
    
    class Config:
        from_attributes = True


# ============== Model Schemas ==============
class ModelBase(BaseModel):
    name: str
    description: Optional[str] = None
    model_type: Optional[str] = "yolo"
    framework: Optional[str] = "ultralytics"
    classes: Optional[List[str]] = None
    is_public: Optional[bool] = False


class ModelCreate(ModelBase):
    file_path: str


class ModelUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    is_public: Optional[bool] = None


class ModelResponse(ModelBase):
    id: str
    user_id: str
    file_path: str
    is_active: bool
    metrics: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True