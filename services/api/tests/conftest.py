from collections.abc import Iterator

import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def api_client() -> Iterator[tuple[TestClient, fakeredis.aioredis.FakeRedis]]:
    redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    settings = Settings(
        _env_file=None,
        redis_url="redis://localhost:6379/0",
        room_ttl_seconds=3600,
    )
    app = create_app(settings, redis)
    with TestClient(app) as client:
        yield client, redis
