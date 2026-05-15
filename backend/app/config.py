from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Ollama config (gratis, local)
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1:8b"

    # Anthropic API (opcional, para futuro upgrade de pago)
    anthropic_api_key: str = ""

    # Proveedor de IA: "ollama" (gratis) o "anthropic" (pago)
    ai_provider: str = "ollama"

    # App config
    chroma_persist_dir: str = "./chroma_data"
    max_upload_size_mb: int = 20
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    class Config:
        env_file = ".env"


settings = Settings()
