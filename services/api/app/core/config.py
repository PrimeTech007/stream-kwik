import ipaddress
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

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
    node_env: str | None = Field(default=None, exclude=True)
    vercel_env: str | None = Field(default=None, exclude=True)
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

    def validate_redis_configuration(self) -> None:
        is_production = (self.node_env or "").casefold() == "production"
        is_vercel_deployment = (self.vercel_env or "").casefold() in {
            "production",
            "preview",
        }
        if not is_production and not is_vercel_deployment:
            return

        try:
            parsed_url = urlsplit(self.redis_url)
            hostname = parsed_url.hostname
        except ValueError:
            hostname = None
            parsed_url = None

        is_loopback = False
        if hostname:
            normalized_hostname = hostname.rstrip(".").casefold()
            is_loopback = normalized_hostname == "localhost" or normalized_hostname.endswith(
                ".localhost"
            )
            try:
                is_loopback = is_loopback or ipaddress.ip_address(
                    normalized_hostname
                ).is_loopback
            except ValueError:
                pass

        if (
            parsed_url is None
            or parsed_url.scheme not in {"redis", "rediss"}
            or not hostname
            or is_loopback
        ):
            raise RuntimeError(
                "Production Redis configuration is invalid: set REDIS_URL to a "
                "reachable remote Redis URL (redis:// or rediss://); localhost "
                "is not allowed."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()
