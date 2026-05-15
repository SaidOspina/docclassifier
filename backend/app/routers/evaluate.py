from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.models.schemas import EvaluateResponse, FeedbackRequest
from app.services.extractor import extract_text
from app.services.classifier import classify_document
from app.services.vector_store import vector_store
from app.config import settings

router = APIRouter(prefix="/evaluate", tags=["Evaluación"])


@router.post("/", response_model=EvaluateResponse)
async def evaluate_document(
    file: UploadFile = File(...),
    category: str = Form("general"),
    module: str = Form("general"),
):
    """Evaluar un documento nuevo basado en el entrenamiento previo."""
    stats = vector_store.get_stats(module=module)
    if stats["total_documents"] == 0:
        raise HTTPException(
            status_code=400,
            detail="No hay documentos de entrenamiento. Suba documentos aprobados y denegados primero.",
        )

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
            detail="No se pudo extraer texto del documento.",
        )

    try:
        result = await classify_document(text, category, module)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))

    return EvaluateResponse(
        decision=result.get("decision", "pending"),
        confidence=result.get("confidence", 0.0),
        reasoning=result.get("reasoning", ""),
        similar_documents=result.get("similar_documents", []),
        suggestions=result.get("suggestions", []),
    )


@router.post("/feedback")
async def submit_feedback(feedback: FeedbackRequest):
    """Enviar retroalimentación para corregir una decisión y mejorar el modelo."""
    try:
        vector_store.update_document(
            doc_id=feedback.document_id,
            status=feedback.correct_status.value,
            reason=feedback.correct_reason,
            module=feedback.module,
        )
        return {
            "message": "Retroalimentación registrada. El sistema aprenderá de esta corrección.",
            "document_id": feedback.document_id,
        }
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Documento no encontrado: {e}")
