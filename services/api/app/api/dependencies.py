from typing import Annotated

from fastapi import Depends, Header, Request
from redis.asyncio import Redis

from app.core.errors import ApiError
from app.repositories.redis_rooms import RedisRoomRepository
from app.schemas.contracts import RoomParticipant


def get_repository(request: Request) -> RedisRoomRepository:
    return RedisRoomRepository(request.app.state.redis, request.app.state.settings)


async def get_bearer_credential(
    authorization: Annotated[str | None, Header()] = None,
) -> str:
    if not authorization:
        raise ApiError(401, "unauthorized", "A room session credential is required.")
    scheme, separator, credential = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not credential.strip():
        raise ApiError(401, "unauthorized", "A valid bearer room session is required.")
    return credential.strip()


async def get_current_participant(
    room_code: str,
    credential: Annotated[str, Depends(get_bearer_credential)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> RoomParticipant:
    return await repository.get_participant_for_credential(room_code.upper(), credential)


def get_redis(request: Request) -> Redis:
    return request.app.state.redis
