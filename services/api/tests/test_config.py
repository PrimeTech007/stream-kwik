import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_redis_url_is_loaded_from_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    redis_url = "rediss://default:placeholder@redis.example.test:6380/0"
    monkeypatch.setenv("REDIS_URL", redis_url)
    monkeypatch.setenv("VERCEL_ENV", "production")

    settings = Settings(_env_file=None)

    assert settings.redis_url == redis_url
    settings.validate_redis_configuration()


@pytest.mark.parametrize(
    "redis_url",
    [
        "redis://localhost:6379/0",
        "redis://default:do-not-log@localhost:6379/0",
        "redis://127.2.3.4:6379/0",
        "redis://[::1]:6379/0",
        "redis://redis.example.test:6379/0",
        "rediss://localhost:6379/0",
        "rediss://127.0.0.1:6379/0",
    ],
)
def test_production_rejects_non_tls_or_loopback_redis_urls(redis_url: str) -> None:
    settings = Settings(
        _env_file=None,
        node_env="production",
        redis_url=redis_url,
    )

    with pytest.raises(RuntimeError, match="TLS rediss:// URL") as error:
        settings.validate_redis_configuration()
    assert "do-not-log" not in str(error.value)


def test_local_development_allows_non_tls_redis_url() -> None:
    settings = Settings(
        _env_file=None,
        node_env="development",
        redis_url="redis://localhost:6379/0",
    )

    settings.validate_redis_configuration()


def test_production_rejects_default_redis_url() -> None:
    settings = Settings(_env_file=None, vercel_env="production")

    with pytest.raises(RuntimeError, match="set REDIS_URL"):
        settings.validate_redis_configuration()


def test_production_mode_from_environment_rejects_default_redis_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("NODE_ENV", "production")
    monkeypatch.delenv("VERCEL_ENV", raising=False)
    monkeypatch.delenv("REDIS_URL", raising=False)
    settings = Settings(_env_file=None)

    with pytest.raises(RuntimeError, match="set REDIS_URL"):
        settings.validate_redis_configuration()


def test_production_startup_rejects_default_redis_url() -> None:
    app = create_app(
        Settings(_env_file=None, vercel_env="production"),
        fakeredis.aioredis.FakeRedis(decode_responses=True),
    )

    with pytest.raises(RuntimeError, match="set REDIS_URL"):
        with TestClient(app):
            pass


def test_local_development_keeps_local_redis_default() -> None:
    settings = Settings(
        _env_file=None,
        node_env="development",
        redis_url="redis://localhost:6379/0",
    )

    settings.validate_redis_configuration()
