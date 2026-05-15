from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query
from app.models.schemas import (
    DocumentStatus,
    TrainDocumentResponse,
    DocumentRecord,
    StatsResponse,
)
from app.services.extractor import extract_text
from app.services.vector_store import vector_store
from app.config import settings

router = APIRouter(prefix="/train", tags=["Entrenamiento"])


@router.post("/upload", response_model=TrainDocumentResponse)
async def upload_training_document(
    file: UploadFile = File(...),
    status: DocumentStatus = Form(...),
    reason: str = Form(""),
    category: str = Form("general"),
    module: str = Form("general"),
):
    """Subir un documento con su clasificación para entrenar el sistema."""
    contents = await file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Archivo excede el límite de {settings.max_upload_size_mb}MB",
        )

    try:
        text = await extract_text(contents, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No se pudo extraer texto del documento. Verifique el archivo.",
        )

    doc_id = vector_store.add_document(
        text=text,
        filename=file.filename,
        status=status.value,
        reason=reason,
        category=category,
        module=module,
    )

    docs = vector_store.get_all_documents(module=module)
    created = next((d["created_at"] for d in docs if d["id"] == doc_id), "")

    return TrainDocumentResponse(
        id=doc_id,
        filename=file.filename,
        status=status,
        reason=reason,
        category=category,
        module=module,
        created_at=created,
    )


@router.get("/documents", response_model=list[DocumentRecord])
async def list_training_documents(module: str = Query("general")):
    """Listar todos los documentos de entrenamiento de un módulo."""
    docs = vector_store.get_all_documents(module=module)
    return [
        DocumentRecord(
            id=d["id"],
            filename=d.get("filename", ""),
            status=d.get("status", "pending"),
            reason=d.get("reason", ""),
            category=d.get("category", "general"),
            created_at=d.get("created_at", ""),
            text_preview=d.get("text_preview", ""),
        )
        for d in docs
    ]


@router.get("/stats", response_model=StatsResponse)
async def get_training_stats(module: str = Query("general")):
    """Obtener estadísticas del entrenamiento de un módulo."""
    return vector_store.get_stats(module=module)


@router.delete("/documents/{doc_id}")
async def delete_training_document(doc_id: str, module: str = Query("general")):
    """Eliminar un documento de entrenamiento."""
    try:
        vector_store.delete_document(doc_id, module=module)
        return {"message": "Documento eliminado correctamente", "id": doc_id}
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Documento no encontrado: {e}")
