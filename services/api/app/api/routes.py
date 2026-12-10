import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from livekit import api as livekit_api
from pydantic import BaseModel
from redis.exceptions import RedisError

from app.api.dependencies import (
    get_bearer_credential,
    get_current_participant,
    get_repository,
)
from app.core.config import Settings
from app.core.errors import ApiError
from app.repositories.redis_rooms import RedisRoomRepository
from app.services.livekit import apply_livekit_permissions
from app.schemas.contracts import (
    ErrorResponse,
    LeaveResponse,
    LiveKitTokenResponse,
    ParticipantResponse,
    ParticipantRole,
    RoomParticipant,
    ParticipantsResponse,
    PermissionsUpdateRequest,
    RoomCreationRequest,
    RoomJoinRequest,
    RoomPolicyUpdateRequest,
    RoomResponse,
    RoomSessionResponse,
    WebSocketTicketResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter()


class HealthResponse(BaseModel):
    status: str


@router.get("/health", response_model=HealthResponse)
@router.get("/api/v1/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/health/redis", response_model=HealthResponse)
@router.get("/api/v1/health/redis", response_model=HealthResponse)
async def redis_health(
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> HealthResponse:
    try:
        await repository.redis.ping()
    except RedisError as exc:
        logger.warning("Redis health check failed: %s", type(exc).__name__)
        raise ApiError(503, "redis_unavailable", "Room services are temporarily unavailable.") from exc
    return HealthResponse(status="ok")


async def _apply_rate_limit(
    request: Request,
    repository: RedisRoomRepository,
    action: str,
    limit: int,
) -> None:
    client_address = request.client.host if request.client else "unknown"
    await repository.allow_request(action, client_address, limit)


@router.post(
    "/api/v1/rooms",
    response_model=RoomSessionResponse,
    status_code=201,
    responses={429: {"model": ErrorResponse}},
)
async def create_room(
    body: RoomCreationRequest,
    request: Request,
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> RoomSessionResponse:
    settings: Settings = request.app.state.settings
    await _apply_rate_limit(request, repository, "create", settings.create_rate_limit)
    room, participant, credential = await repository.create_room(body)
    return RoomSessionResponse(room=room, participant=participant, session_credential=credential)


def _request_credential(authorization: str | None) -> str | None:
    if authorization is None:
        return None
    scheme, separator, credential = authorization.partition(" ")
    if scheme.lower() != "bearer" or not separator or not credential.strip():
        raise ApiError(401, "unauthorized", "A valid bearer room session is required.")
    return credential.strip()


@router.get("/api/v1/rooms/{room_code}", response_model=RoomResponse)
async def get_room(
    room_code: str,
    participant: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> RoomResponse:
    del participant
    return RoomResponse(room=await repository.get_room(room_code.upper()))


@router.post(
    "/api/v1/rooms/{room_code}/join",
    response_model=RoomSessionResponse,
    status_code=200,
)
async def join_room(
    room_code: str,
    body: RoomJoinRequest,
    request: Request,
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> RoomSessionResponse:
    settings: Settings = request.app.state.settings
    await _apply_rate_limit(request, repository, "join", settings.join_rate_limit)
    existing_credential = _request_credential(request.headers.get("authorization"))
    participant, issued_credential = await repository.join_room(
        room_code.upper(), body.display_name, body.avatar, existing_credential
    )
    room = await repository.get_room(room_code.upper())
    await repository.publish_event(
        room_code.upper(),
        {
            "type": "participant.updated" if existing_credential else "participant.joined",
            "participant": participant.model_dump(mode="json", by_alias=True),
        },
    )
    return RoomSessionResponse(
        room=room,
        participant=participant,
        session_credential=issued_credential,
    )


@router.post("/api/v1/rooms/{room_code}/leave", response_model=LeaveResponse)
async def leave_room(
    room_code: str,
    credential: Annotated[str, Depends(get_bearer_credential)],
    participant: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> LeaveResponse:
    member = participant
    status = await repository.leave_room(room_code.upper(), member, credential)
    await repository.publish_event(
        room_code.upper(),
        {"type": "room.ended"} if status == "ended" else {
            "type": "participant.left",
            "participantId": member.id,
        },
    )
    return LeaveResponse(status=status)


@router.get(
    "/api/v1/rooms/{room_code}/participants",
    response_model=ParticipantsResponse,
)
async def get_participants(
    room_code: str,
    participant: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> ParticipantsResponse:
    del participant
    room = await repository.get_room(room_code.upper())
    return ParticipantsResponse(participants=room.participants)


@router.patch(
    "/api/v1/rooms/{room_code}/participants/{participant_id}/permissions",
    response_model=ParticipantResponse,
)
async def update_participant_permissions(
    room_code: str,
    participant_id: str,
    body: PermissionsUpdateRequest,
    caller: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> ParticipantResponse:
    updated = await repository.update_permissions(
        room_code.upper(),
        caller.id,
        participant_id,
        body.permissions,
        ParticipantRole(body.role) if body.role else None,
    )
    room = await repository.get_room(room_code.upper())
    await apply_livekit_permissions(repository.settings, room.id, updated)
    await repository.publish_event(
        room_code.upper(),
        {
            "type": "participant.updated",
            "participant": updated.model_dump(mode="json", by_alias=True),
        },
    )
    return ParticipantResponse(participant=updated)


@router.patch("/api/v1/rooms/{room_code}/policy", response_model=RoomResponse)
async def update_room_policy(
    room_code: str,
    body: RoomPolicyUpdateRequest,
    caller: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> RoomResponse:
    await repository.update_room_policy(
        room_code.upper(), caller.id, body.playback_permission
    )
    room = await repository.get_room(room_code.upper())
    await repository.publish_event(
        room_code.upper(), {"type": "room.state", "room": room.model_dump(mode="json", by_alias=True)}
    )
    return RoomResponse(room=room)


@router.post(
    "/api/v1/rooms/{room_code}/websocket-ticket",
    response_model=WebSocketTicketResponse,
)
async def create_websocket_ticket(
    room_code: str,
    credential: Annotated[str, Depends(get_bearer_credential)],
    participant: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> WebSocketTicketResponse:
    ticket = await repository.issue_websocket_ticket(
        room_code.upper(), participant, credential
    )
    return WebSocketTicketResponse(
        ticket=ticket,
        expires_in_seconds=repository.settings.websocket_ticket_ttl_seconds,
    )


@router.post(
    "/api/v1/rooms/{room_code}/livekit-token",
    response_model=LiveKitTokenResponse,
)
async def create_livekit_token(
    room_code: str,
    participant: Annotated[RoomParticipant, Depends(get_current_participant)],
    repository: Annotated[RedisRoomRepository, Depends(get_repository)],
) -> LiveKitTokenResponse:
    settings: Settings = repository.settings
    if not (settings.livekit_url and settings.livekit_api_key and settings.livekit_api_secret):
        raise ApiError(503, "livekit_not_configured", "LiveKit credentials are not configured.")

    room = await repository.get_room(room_code.upper())
    allowed_sources = []
    if participant.permissions.camera:
        allowed_sources.append("camera")
    if participant.permissions.microphone:
        allowed_sources.append("microphone")
    if participant.permissions.movie_share:
        allowed_sources.append("unknown")
    if participant.permissions.screen_share:
        allowed_sources.extend(["screen_share", "screen_share_audio"])

    expires_at = datetime.now(UTC) + timedelta(seconds=settings.livekit_token_ttl_seconds)
    access_token = (
        livekit_api.AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
        .with_identity(participant.id)
        .with_ttl(timedelta(seconds=settings.livekit_token_ttl_seconds))
        .with_grants(
            livekit_api.VideoGrants(
                room_join=True,
                room=room.id,
                can_publish=bool(allowed_sources),
                can_publish_sources=allowed_sources,
                can_subscribe=True,
                can_publish_data=False,
            )
        )
    )
    try:
        token = access_token.to_jwt()
    except (ValueError, TypeError) as exc:
        logger.error("LiveKit token generation failed: %s", type(exc).__name__)
        raise ApiError(503, "livekit_token_failed", "Could not create a LiveKit access token.") from exc

    return LiveKitTokenResponse(url=settings.livekit_url, token=token, expires_at=expires_at)
