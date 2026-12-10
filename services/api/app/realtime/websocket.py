import asyncio
import json
import logging
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import TypeAdapter, ValidationError
from redis.exceptions import RedisError

from app.core.errors import ApiError
from app.repositories.redis_rooms import RedisRoomRepository
from app.schemas.contracts import (
    ChatSendEvent,
    ClientRoomEvent,
    PlaybackUpdateEvent,
    ReactionSendEvent,
)

logger = logging.getLogger(__name__)
router = APIRouter()
client_event_adapter = TypeAdapter(ClientRoomEvent)


def _ticket_from_protocols(websocket: WebSocket) -> str | None:
    protocols = websocket.headers.get("sec-websocket-protocol", "").split(",")
    for protocol in protocols:
        value = protocol.strip()
        if value.startswith("ticket."):
            return value.removeprefix("ticket.")
    return None


async def _send_error(websocket: WebSocket, code: str, message: str) -> None:
    await websocket.send_json(
        {"type": "error", "error": {"code": code, "message": message}}
    )


async def _handle_event(
    code: str,
    participant_id: str,
    event: ClientRoomEvent,
    repository: RedisRoomRepository,
    websocket: WebSocket,
) -> None:
    if isinstance(event, PlaybackUpdateEvent):
        playback_state = await repository.update_playback(
            code,
            participant_id,
            event.status,
            event.position_ms,
            event.playback_rate,
        )
        await repository.publish_event(
            code,
            {
                "type": "playback.updated",
                "playbackState": playback_state.model_dump(mode="json", by_alias=True),
            },
        )
        return

    if isinstance(event, ChatSendEvent):
        if websocket.client:
            await repository.allow_request(
                f"chat:{participant_id}",
                websocket.client.host,
                40,
            )
        message = {
            "type": "chat.message",
            "id": str(uuid.uuid4()),
            "participantId": participant_id,
            "text": event.text,
            "createdAt": datetime.now(UTC).isoformat(),
        }
        await repository.publish_if_allowed(code, participant_id, "chat", message)
        return

    if isinstance(event, ReactionSendEvent):
        if websocket.client:
            await repository.allow_request(
                f"reaction:{participant_id}",
                websocket.client.host,
                60,
            )
        reaction = {
            "type": "reaction.received",
            "participantId": participant_id,
            "reaction": event.reaction,
            "createdAt": datetime.now(UTC).isoformat(),
        }
        await repository.publish_if_allowed(code, participant_id, "reactions", reaction)


@router.websocket("/api/v1/rooms/{room_code}/ws")
async def room_websocket(websocket: WebSocket, room_code: str) -> None:
    code = room_code.upper()
    ticket = _ticket_from_protocols(websocket)
    if not ticket:
        await websocket.close(code=4401, reason="A room WebSocket ticket is required.")
        return

    repository = RedisRoomRepository(
        websocket.app.state.redis,
        websocket.app.state.settings,
    )
    ticket_data = await repository.consume_websocket_ticket(ticket)
    if not ticket_data or ticket_data.get("code") != code:
        await websocket.close(code=4401, reason="The room WebSocket ticket is invalid or expired.")
        return

    participant = await repository.participant_for_digest(
        code,
        ticket_data["participant_id"],
        ticket_data["credential_digest"],
    )
    if not participant:
        await websocket.close(code=4401, reason="The room session is no longer valid.")
        return

    pubsub = repository.redis.pubsub()
    await pubsub.subscribe(repository._channel(code))
    online_participant = await repository.set_online(code, participant.id, True)
    if online_participant:
        await repository.publish_event(
            code,
            {
                "type": "participant.updated",
                "participant": online_participant.model_dump(mode="json", by_alias=True),
            },
        )
    await websocket.accept(subprotocol="streamkwik.v1")
    room = await repository.get_room(code)
    await websocket.send_json(
        {"type": "room.state", "room": room.model_dump(mode="json", by_alias=True)}
    )

    async def relay_events() -> None:
        async for message in pubsub.listen():
            if message.get("type") == "message":
                await websocket.send_text(message["data"])

    relay_task = asyncio.create_task(relay_events())
    try:
        while True:
            raw_event = await websocket.receive_json()
            try:
                event = client_event_adapter.validate_python(raw_event)
                await _handle_event(code, participant.id, event, repository, websocket)
            except ValidationError:
                await _send_error(websocket, "invalid_event", "The room event payload is invalid.")
            except ApiError as exc:
                await _send_error(websocket, exc.code, exc.message)
    except WebSocketDisconnect:
        pass
    except RedisError:
        logger.exception("Redis failed while handling room WebSocket")
        try:
            await websocket.close(code=1011, reason="Room services are temporarily unavailable.")
        except RuntimeError:
            pass
    finally:
        relay_task.cancel()
        await asyncio.gather(relay_task, return_exceptions=True)
        await pubsub.unsubscribe(repository._channel(code))
        await pubsub.aclose()
        try:
            offline_participant = await repository.set_online(code, participant.id, False)
            if offline_participant:
                await repository.publish_event(
                    code,
                    {
                        "type": "participant.updated",
                        "participant": offline_participant.model_dump(
                            mode="json", by_alias=True
                        ),
                    },
                )
        except RedisError:
            logger.exception("Could not update participant presence after WebSocket close")
