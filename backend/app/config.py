from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


def _split_keys(raw: str) -> list[str]:
    return [k.strip() for k in raw.split(",") if k.strip() and not k.strip().endswith(("key1", "key2", "key3", "key4", "key5", "key6"))]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # WAHA
    waha_base_url: str = "http://localhost:3000"
    waha_api_key: str = "changeme"
    waha_session: str = "default"

    # Business
    active_business_id: str = "demo_studio"

    # API Key Pools
    groq_api_keys: str = ""
    gemini_api_keys: str = ""
    nvidia_api_keys: str = ""
    sarvam_api_keys: str = ""
    cartesia_api_keys: str = ""
    google_sheets_webhook_url: str = ""

    # Server
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    database_path: str = "./data/agent.db"
    admin_cors_origins: str = "http://localhost:3001,http://127.0.0.1:3001"
    admin_api_token: str = ""
    waha_webhook_secret: str = ""

    def keys_for(self, provider: str) -> list[str]:
        raw = getattr(self, f"{provider}_api_keys", "")
        return _split_keys(raw)

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.admin_cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
