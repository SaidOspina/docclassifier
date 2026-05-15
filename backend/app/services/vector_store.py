import chromadb
from chromadb.config import Settings as ChromaSettings
from datetime import datetime
import uuid

from app.config import settings


class VectorStore:
    """Manages document embeddings and similarity search with ChromaDB.
    Supports multiple independent modules (e.g. 'general', 'health') via separate collections.
    """

    def __init__(self):
        self._client = chromadb.PersistentClient(
            path=settings.chroma_persist_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self._collections: dict[str, object] = {}

    def _get_collection(self, module: str = "general"):
        if module not in self._collections:
            # "general" maps to "documents" for backward compatibility
            collection_name = "documents" if module == "general" else f"{module}_documents"
            self._collections[module] = self._client.get_or_create_collection(
                name=collection_name,
                metadata={"hnsw:space": "cosine"},
            )
        return self._collections[module]

    def add_document(
        self,
        text: str,
        filename: str,
        status: str,
        reason: str,
        category: str,
        module: str = "general",
    ) -> tuple[str, str]:
        """Store a document with its classification metadata. Returns (doc_id, created_at)."""
        collection = self._get_collection(module)
        doc_id = str(uuid.uuid4())
        now = datetime.utcnow().isoformat()

        collection.add(
            documents=[text[:8000]],
            metadatas=[
                {
                    "filename": filename,
                    "status": status,
                    "reason": reason,
                    "category": category,
                    "created_at": now,
                    "text_preview": text[:300],
                }
            ],
            ids=[doc_id],
        )
        return doc_id, now

    def find_similar(
        self,
        text: str,
        n_results: int = 5,
        category: str | None = None,
        module: str = "general",
    ):
        """Find the most similar documents to the given text."""
        collection = self._get_collection(module)
        where_filter = {"category": category} if category else None
        count = collection.count()

        if count == 0:
            return {"ids": [[]], "documents": [[]], "metadatas": [[]], "distances": [[]]}

        actual_n = min(n_results, count)

        results = collection.query(
            query_texts=[text[:8000]],
            n_results=actual_n,
            where=where_filter or None,
        )
        return results

    def get_all_documents(self, module: str = "general") -> list[dict]:
        """Retrieve all stored documents with metadata."""
        collection = self._get_collection(module)
        count = collection.count()
        if count == 0:
            return []

        results = collection.get(include=["metadatas"])
        docs = []
        for i, doc_id in enumerate(results["ids"]):
            meta = results["metadatas"][i]
            docs.append({"id": doc_id, **meta})
        return docs

    def get_stats(self, module: str = "general") -> dict:
        """Get summary statistics of the training data for a module."""
        docs = self.get_all_documents(module)
        stats = {
            "total_documents": len(docs),
            "approved": sum(1 for d in docs if d.get("status") == "approved"),
            "denied": sum(1 for d in docs if d.get("status") == "denied"),
            "categories": {},
        }
        for d in docs:
            cat = d.get("category", "general")
            stats["categories"][cat] = stats["categories"].get(cat, 0) + 1
        return stats

    def update_document(self, doc_id: str, status: str, reason: str, module: str = "general"):
        """Update a document's classification (for feedback loop)."""
        collection = self._get_collection(module)
        existing = collection.get(ids=[doc_id], include=["metadatas"])
        current_meta = existing["metadatas"][0] if existing["metadatas"] else {}
        collection.update(
            ids=[doc_id],
            metadatas=[{**current_meta, "status": status, "reason": reason}],
        )

    def delete_document(self, doc_id: str, module: str = "general"):
        """Remove a document from the store."""
        collection = self._get_collection(module)
        collection.delete(ids=[doc_id])


# Singleton instance
vector_store = VectorStore()
