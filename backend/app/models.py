from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, JSON, Boolean
from sqlalchemy.orm import relationship  # <- IMPORTANTE: esta importação deve existir
from sqlalchemy.sql import func
import uuid

from .database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100))
    is_active = Column(Boolean, default=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    last_login = Column(DateTime)
    
    # Relacionamentos
    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
    annotations = relationship("Annotation", back_populates="user", cascade="all, delete-orphan")
    models = relationship("UserModel", back_populates="user", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    video_path = Column(String(500))
    status = Column(String(20), default="active")
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    config = Column(JSON, default={})
    
    owner = relationship("User", back_populates="projects")
    frames = relationship("ProjectFrame", back_populates="project", cascade="all, delete-orphan")
    annotations = relationship("Annotation", back_populates="project", cascade="all, delete-orphan")


class ProjectFrame(Base):
    __tablename__ = "project_frames"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    frame_number = Column(Integer, nullable=False)
    frame_path = Column(String(500))
    width = Column(Integer)
    height = Column(Integer)
    timestamp = Column(String(20))
    processed = Column(Boolean, default=False)
    
    project = relationship("Project", back_populates="frames")
    annotations = relationship("Annotation", back_populates="frame", cascade="all, delete-orphan")


class Annotation(Base):
    __tablename__ = "annotations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    frame_id = Column(String(36), ForeignKey("project_frames.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    class_name = Column(String(100), nullable=False)
    confidence = Column(Float, default=1.0)
    annotation_type = Column(String(20), default="bbox")
    
    x1 = Column(Float)
    y1 = Column(Float)
    x2 = Column(Float)
    y2 = Column(Float)
    polygon = Column(JSON)
    
    track_id = Column(String(50))
    source = Column(String(20), default="manual")
    extra_data = Column(JSON, default={})
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    
    project = relationship("Project", back_populates="annotations")
    frame = relationship("ProjectFrame", back_populates="annotations")
    user = relationship("User", back_populates="annotations")


class UserModel(Base):
    __tablename__ = "user_models"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    file_path = Column(String(500), nullable=False)
    model_type = Column(String(20), default="yolo")
    framework = Column(String(20), default="ultralytics")
    classes = Column(JSON)
    metrics = Column(JSON)
    is_active = Column(Boolean, default=False)
    is_public = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    
    user = relationship("User", back_populates="models")


class ExportHistory(Base):
    __tablename__ = "export_history"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    format = Column(String(20), nullable=False)
    file_path = Column(String(500))
    annotation_count = Column(Integer, default=0)
    status = Column(String(20), default="completed")
    created_at = Column(DateTime, server_default=func.now())