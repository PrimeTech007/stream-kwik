from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[4] / ".env",
        env_ignore_empty=True,
        extra="ignore",
    )

    api_host: str = "127.0.0.1"
    api_port: int = Field(default=4000, ge=1, le=65535)
    redis_url: str = "redis://localhost:6379/0"
    cors_origins: str = "http://localhost:3000"
    room_ttl_seconds: int = Field(default=21_600, ge=60, le=604_800)
    room_tombstone_grace_seconds: int = Field(default=86_400, ge=60, le=604_800)
    room_code_length: int = Field(default=10, ge=8, le=16)
    create_rate_limit: int = Field(default=10, ge=1)
    join_rate_limit: int = Field(default=30, ge=1)
    rate_limit_window_seconds: int = Field(default=600, ge=1)
    livekit_url: str | None = None
    livekit_api_key: str | None = None
    livekit_api_secret: str | None = None
    livekit_token_ttl_seconds: int = Field(default=600, ge=60, le=3600)
    websocket_ticket_ttl_seconds: int = Field(default=60, ge=10, le=300)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
