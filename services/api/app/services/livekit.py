import logging

import aiohttp
from livekit import api as livekit_api
from livekit.api.twirp_client import ServerError

from app.core.config import Settings
from app.core.errors import ApiError
from app.schemas.contracts import RoomParticipant

logger = logging.getLogger(__name__)


async def apply_livekit_permissions(
    settings: Settings,
    room_id: str,
    participant: RoomParticipant,
) -> None:
    if not (
        settings.livekit_url
        and settings.livekit_api_key
        and settings.livekit_api_secret
    ):
        return

    client = livekit_api.LiveKitAPI(
        settings.livekit_url,
        settings.livekit_api_key,
        settings.livekit_api_secret,
    )
    try:
        participants = await client.room.list_participants(
            livekit_api.ListParticipantsRequest(room=room_id)
        )
        if not any(item.identity == participant.id for item in participants.participants):
            return

        sources: list[str] = []
        if participant.permissions.camera:
            sources.append("camera")
        if participant.permissions.microphone:
            sources.append("microphone")
        if participant.permissions.screen_share:
            sources.extend(["screen_share", "screen_share_audio"])

        permission = livekit_api.ParticipantPermission(
            can_publish=bool(sources),
            can_subscribe=True,
            can_publish_data=False,
        )
        permission.can_publish_sources.extend(sources)
        await client.room.update_participant(
            livekit_api.UpdateParticipantRequest(
                room=room_id,
                identity=participant.id,
                permission=permission,
            )
        )
    except (ServerError, aiohttp.ClientError, TimeoutError) as exc:
        logger.error(
            "LiveKit permission update failed for participant %s: %s",
            participant.id,
            type(exc).__name__,
        )
        raise ApiError(
            503,
            "livekit_permission_update_failed",
            "Room permissions were saved, but LiveKit could not update the active participant.",
        ) from exc
    finally:
        await client.aclose()
