from pydantic import BaseModel, Field
from enum import Enum
from datetime import datetime


class DocumentStatus(str, Enum):
    APPROVED = "approved"
    DENIED = "denied"
    PENDING = "pending"


class TrainDocumentRequest(BaseModel):
    status: DocumentStatus = Field(..., description="Aprobado o denegado")
    reason: str = Field("", description="Razón o concepto de la decisión")
    category: str = Field("general", description="Categoría del documento")
    module: str = Field("general", description="Módulo: 'general' o 'health'")


class TrainDocumentResponse(BaseModel):
    id: str
    filename: str
    status: DocumentStatus
    reason: str
    category: str
    module: str = "general"
    created_at: str


class EvaluateResponse(BaseModel):
    decision: DocumentStatus
    confidence: float = Field(..., ge=0, le=1)
    reasoning: str
    similar_documents: list[dict]
    suggestions: list[str]


class DocumentRecord(BaseModel):
    id: str
    filename: str
    status: DocumentStatus
    reason: str
    category: str
    created_at: str
    text_preview: str = ""


class StatsResponse(BaseModel):
    total_documents: int
    approved: int
    denied: int
    categories: dict[str, int]


class FeedbackRequest(BaseModel):
    document_id: str
    correct_status: DocumentStatus
    correct_reason: str = ""
    module: str = "general"
