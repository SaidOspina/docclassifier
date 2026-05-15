from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import train, evaluate


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    from app.services.classifier import _ollama_client
    await _ollama_client.aclose()


app = FastAPI(
    lifespan=lifespan,
    title="DocClassifier AI",
    description=(
        "Sistema inteligente de clasificación de documentos. "
        "Aprende de documentos aprobados y denegados para evaluar nuevos documentos automáticamente."
    ),
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(train.router, prefix="/api")
app.include_router(evaluate.router, prefix="/api")


@app.get("/")
async def root():
    return {
        "name": "DocClassifier AI",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/api/health")
async def health_check():
    from app.services.vector_store import vector_store
    from app.services.classifier import check_ollama_status

    stats = vector_store.get_stats()
    ollama = await check_ollama_status()

    return {
        "status": "healthy",
        "ai_provider": settings.ai_provider,
        "ollama": ollama,
        "training_documents": stats["total_documents"],
        "approved": stats["approved"],
        "denied": stats["denied"],
    }


@app.get("/api/ollama/status")
async def ollama_status():
    """Check Ollama connection and model availability."""
    from app.services.classifier import check_ollama_status
    return await check_ollama_status()
