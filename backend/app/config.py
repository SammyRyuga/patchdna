from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env", extra="ignore"
    )
    hindsight_api_key: SecretStr = SecretStr("")
    hindsight_base_url: str = "https://api.hindsight.ai"
    hindsight_bank_id: str = Field("patchdna", pattern=r"^[a-zA-Z0-9_-]{1,48}$")
    groq_api_key: SecretStr = SecretStr("")
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_model: str = "openai/gpt-oss-120b"
    database_url: str = "sqlite:///./patchdna.db"
    frontend_url: str = "http://localhost:5173"
    frontend_dist_dir: Path | None = None
    demo_only: bool = False


@lru_cache
def get_settings():
    return Settings()
