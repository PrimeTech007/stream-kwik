import asyncio
import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from redis.asyncio import Redis

from app.core.config import Settings
from app.core.errors import ApiError
from app.core.security import credential_digest, new_credential, new_room_code, rate_limit_key
from app.schemas.contracts import (
    ParticipantPermission,
    ParticipantRole,
    PlaybackPermission,
    PlaybackState,
    Room,
    RoomCreationRequest,
    RoomParticipant,
    RoomStatus,
)

CREATE_ROOM_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 1 or redis.call('EXISTS', KEYS[4]) == 1 then
  return 0
end
redis.call('HSET', KEYS[1],
  'id', ARGV[1],
  'code', ARGV[2],
  'name', ARGV[3],
  'status', 'WAITING',
  'host_participant_id', ARGV[4],
  'participant_limit', ARGV[5],
  'playback_permission', ARGV[6],
  'created_at', ARGV[7],
  'expires_at', ARGV[8],
  'playback_state', ARGV[9])
redis.call('HSET', KEYS[2], ARGV[4], ARGV[10])
redis.call('HSET', KEYS[3], ARGV[11], ARGV[4])
redis.call('EXPIRE', KEYS[1], ARGV[12])
redis.call('EXPIRE', KEYS[2], ARGV[12])
redis.call('EXPIRE', KEYS[3], ARGV[12])
redis.call('SET', KEYS[4], '1', 'EX', ARGV[12] + ARGV[13])
return 1
"""

JOIN_ROOM_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 0 then
  return {-404, ''}
end
if redis.call('HGET', KEYS[1], 'status') == 'ENDED' then
  return {-410, ''}
end
if ARGV[1] ~= '' then
  local existing_id = redis.call('HGET', KEYS[3], ARGV[1])
  if not existing_id then
    return {-401, ''}
  end
  local existing_json = redis.call('HGET', KEYS[2], existing_id)
  if not existing_json then
    return {-401, ''}
  end
  local existing = cjson.decode(existing_json)
  existing['isOnline'] = true
  redis.call('HSET', KEYS[2], existing_id, cjson.encode(existing))
  return {2, cjson.encode(existing)}
end
local current_count = redis.call('HLEN', KEYS[2])
local limit = tonumber(redis.call('HGET', KEYS[1], 'participant_limit'))
if current_count >= limit then
  return {-409, ''}
end
local participant = cjson.decode(ARGV[3])
local can_control_playback =
  redis.call('HGET', KEYS[1], 'playback_permission') == 'all'
participant['permissions']['playbackControl'] = can_control_playback
participant['permissions']['seek'] = can_control_playback
participant['permissions']['playbackRate'] = can_control_playback
local participant_json = cjson.encode(participant)
redis.call('HSET', KEYS[2], ARGV[2], participant_json)
redis.call('HSET', KEYS[3], ARGV[4], ARGV[2])
local ttl = redis.call('TTL', KEYS[1])
redis.call('EXPIRE', KEYS[2], ttl)
redis.call('EXPIRE', KEYS[3], ttl)
return {1, participant_json}
"""

LEAVE_ROOM_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 0 then
  return -404
end
local participant_json = redis.call('HGET', KEYS[2], ARGV[1])
if not participant_json then
  return -401
end
local participant = cjson.decode(participant_json)
if participant['role'] == 'HOST' then
  redis.call('HSET', KEYS[1], 'status', 'ENDED')
  redis.call('DEL', KEYS[3])
  local members = redis.call('HGETALL', KEYS[2])
  for index = 2, #members, 2 do
    local member = cjson.decode(members[index])
    member['isOnline'] = false
    redis.call('HSET', KEYS[2], members[index - 1], cjson.encode(member))
  end
  return 2
end
redis.call('HDEL', KEYS[2], ARGV[1])
redis.call('HDEL', KEYS[3], ARGV[2])
return 1
"""

UPDATE_PERMISSIONS_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 0 then
  return {-404, ''}
end
local caller_json = redis.call('HGET', KEYS[2], ARGV[1])
if not caller_json then
  return {-401, ''}
end
local caller = cjson.decode(caller_json)
if caller['role'] ~= 'HOST' then
  return {-403, ''}
end
if ARGV[2] == redis.call('HGET', KEYS[1], 'host_participant_id') then
  return {-400, ''}
end
local target_json = redis.call('HGET', KEYS[2], ARGV[2])
if not target_json then
  return {-404, ''}
end
local target = cjson.decode(target_json)
target['permissions'] = cjson.decode(ARGV[3])
if ARGV[4] ~= '' then
  target['role'] = ARGV[4]
end
local updated = cjson.encode(target)
redis.call('HSET', KEYS[2], ARGV[2], updated)
return {1, updated}
"""

UPDATE_POLICY_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 0 then
  return -404
end
local caller_json = redis.call('HGET', KEYS[2], ARGV[1])
if not caller_json then
  return -401
end
if cjson.decode(caller_json)['role'] ~= 'HOST' then
  return -403
end
redis.call('HSET', KEYS[1], 'playback_permission', ARGV[2])
local members = redis.call('HGETALL', KEYS[2])
local allowed = ARGV[2] == 'all'
for index = 1, #members, 2 do
  local member = cjson.decode(members[index + 1])
  if member['role'] ~= 'HOST' then
    member['permissions']['playbackControl'] = allowed
    member['permissions']['seek'] = allowed
    member['permissions']['playbackRate'] = allowed
    redis.call('HSET', KEYS[2], members[index], cjson.encode(member))
  end
end
return 1
"""

UPDATE_PLAYBACK_SCRIPT = """
if redis.call('EXISTS', KEYS[1]) == 0 then
  return {-404, ''}
end
local member_json = redis.call('HGET', KEYS[2], ARGV[1])
if not member_json then
  return {-401, ''}
end
local member = cjson.decode(member_json)
local permissions = member['permissions']
if member['role'] ~= 'HOST'
  and redis.call('HGET', KEYS[1], 'playback_permission') ~= 'all' then
  return {-403, ''}
end
if not permissions['playbackControl'] then
  return {-403, ''}
end
local current = cjson.decode(redis.call('HGET', KEYS[1], 'playback_state'))
local position = tonumber(ARGV[3])
local rate = tonumber(ARGV[4])
if position ~= current['positionMs'] and not permissions['seek'] then
  return {-403, ''}
end
if rate ~= current['playbackRate'] and not permissions['playbackRate'] then
  return {-403, ''}
end
local updated = {
  status = ARGV[2],
  positionMs = position,
  playbackRate = rate,
  updatedAt = ARGV[5],
  updatedBy = ARGV[1],
  version = current['version'] + 1
}
local encoded = cjson.encode(updated)
redis.call('HSET', KEYS[1], 'playback_state', encoded, 'status',
  string.upper(ARGV[2]))
return {1, encoded}
"""

PUBLISH_IF_ALLOWED_SCRIPT = """
local member_json = redis.call('HGET', KEYS[1], ARGV[1])
if not member_json then
  return -401
end
local member = cjson.decode(member_json)
if not member['permissions'][ARGV[2]] then
  return -403
end
redis.call('PUBLISH', KEYS[2], ARGV[3])
return 1
"""

TAKE_TICKET_SCRIPT = """
local value = redis.call('GET', KEYS[1])
if value then
  redis.call('DEL', KEYS[1])
end
return value
"""

RATE_LIMIT_SCRIPT = """
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
"""


class RedisRoomRepository:
    def __init__(self, redis: Redis, settings: Settings) -> None:
        self.redis = redis
        self.settings = settings

    @staticmethod
    def _meta_key(code: str) -> str:
        return f"room:{code}:meta"

    @staticmethod
    def _participants_key(code: str) -> str:
        return f"room:{code}:participants"

    @staticmethod
    def _sessions_key(code: str) -> str:
        return f"room:{code}:sessions"

    @staticmethod
    def _tombstone_key(code: str) -> str:
        return f"room:{code}:expired"

    @staticmethod
    def _channel(code: str) -> str:
        return f"room:{code}:events"

    async def create_room(self, request: RoomCreationRequest) -> tuple[Room, RoomParticipant, str]:
        for _ in range(10):
            code = new_room_code(self.settings.room_code_length)
            room_id = str(uuid.uuid4())
            participant_id = str(uuid.uuid4())
            credential = new_credential()
            now = datetime.now(UTC)
            expires_at = now + timedelta(seconds=self.settings.room_ttl_seconds)
            permission = ParticipantPermission(
                camera=True,
                microphone=True,
                movie_share=True,
                push_to_talk=True,
                playback_control=True,
                seek=True,
                playback_rate=True,
                reactions=True,
                chat=True,
                screen_share=True,
            )
            host = RoomParticipant(
                id=participant_id,
                display_name="Host",
                avatar="film",
                role=ParticipantRole.HOST,
                permissions=permission,
                is_online=True,
                joined_at=now,
            )
            playback = PlaybackState(updated_at=now)
            meta = {
                "id": room_id,
                "code": code,
                "name": request.name,
                "status": RoomStatus.WAITING.value,
                "host_participant_id": participant_id,
                "participant_limit": str(request.participant_limit),
                "playback_permission": request.playback_permission.value,
                "created_at": now.isoformat(),
                "expires_at": expires_at.isoformat(),
                "playback_state": playback.model_dump_json(by_alias=True),
            }
            created = await self.redis.eval(
                CREATE_ROOM_SCRIPT,
                4,
                self._meta_key(code),
                self._participants_key(code),
                self._sessions_key(code),
                self._tombstone_key(code),
                room_id,
                code,
                request.name,
                participant_id,
                request.participant_limit,
                request.playback_permission.value,
                now.isoformat(),
                expires_at.isoformat(),
                playback.model_dump_json(by_alias=True),
                host.model_dump_json(by_alias=True),
                credential_digest(credential),
                self.settings.room_ttl_seconds,
                self.settings.room_tombstone_grace_seconds,
            )
            if created:
                room = await self.get_room(code)
                return room, host, credential
        raise ApiError(503, "room_code_unavailable", "Could not allocate a unique room code.")

    async def join_room(
        self,
        code: str,
        display_name: str,
        avatar: str,
        existing_credential: str | None,
    ) -> tuple[RoomParticipant, str | None]:
        now = datetime.now(UTC)
        participant_id = str(uuid.uuid4())
        credential = None if existing_credential else new_credential()
        permissions = ParticipantPermission(
            movie_share=False,
            playback_control=False,
            seek=False,
            playback_rate=False,
        )
        participant = RoomParticipant(
            id=participant_id,
            display_name=display_name,
            avatar=avatar,
            role=ParticipantRole.MEMBER,
            permissions=permissions,
            is_online=True,
            joined_at=now,
        )
        result = await self.redis.eval(
            JOIN_ROOM_SCRIPT,
            3,
            self._meta_key(code),
            self._participants_key(code),
            self._sessions_key(code),
            credential_digest(existing_credential) if existing_credential else "",
            participant_id,
            participant.model_dump_json(by_alias=True),
            credential_digest(credential) if credential else "",
        )
        status = int(result[0])
        if status == -404:
            await self._raise_missing_room(code)
        if status == -410:
            raise ApiError(410, "room_ended", "This room has ended.")
        if status == -401:
            raise ApiError(401, "invalid_session", "The saved room session is no longer valid.")
        if status == -409:
            raise ApiError(409, "room_full", "This room already has six participants.")
        member = RoomParticipant.model_validate_json(result[1])
        return member, credential if status == 1 else None

    async def get_room(self, code: str) -> Room:
        meta_key = self._meta_key(code)
        meta, participants = await asyncio.gather(
            self.redis.hgetall(meta_key),
            self.redis.hgetall(self._participants_key(code)),
        )
        if not meta:
            await self._raise_missing_room(code)
        member_models = [
            RoomParticipant.model_validate_json(value) for value in participants.values()
        ]
        member_models.sort(key=lambda member: member.joined_at)
        return Room(
            id=meta["id"],
            code=meta["code"],
            name=meta["name"],
            status=RoomStatus(meta["status"]),
            host_participant_id=meta["host_participant_id"],
            participant_limit=int(meta["participant_limit"]),
            playback_permission=PlaybackPermission(meta["playback_permission"]),
            created_at=datetime.fromisoformat(meta["created_at"]),
            expires_at=datetime.fromisoformat(meta["expires_at"]),
            playback_state=PlaybackState.model_validate_json(meta["playback_state"]),
            participants=member_models,
        )

    async def get_participant_for_credential(
        self, code: str, credential: str
    ) -> RoomParticipant:
        if not await self.redis.exists(self._meta_key(code)):
            await self._raise_missing_room(code)
        digest = credential_digest(credential)
        participant_id = await self.redis.hget(self._sessions_key(code), digest)
        if not participant_id:
            raise ApiError(401, "invalid_session", "A valid room session is required.")
        raw_member = await self.redis.hget(self._participants_key(code), participant_id)
        if not raw_member:
            raise ApiError(401, "invalid_session", "A valid room session is required.")
        room_status = await self.redis.hget(self._meta_key(code), "status")
        if room_status == RoomStatus.ENDED.value:
            raise ApiError(410, "room_ended", "This room has ended.")
        return RoomParticipant.model_validate_json(raw_member)

    async def issue_websocket_ticket(
        self, code: str, participant: RoomParticipant, credential: str
    ) -> str:
        ticket = new_credential()
        ticket_payload = json.dumps(
            {
                "code": code,
                "participant_id": participant.id,
                "credential_digest": credential_digest(credential),
            }
        )
        await self.redis.set(
            f"ws-ticket:{credential_digest(ticket)}",
            ticket_payload,
            ex=self.settings.websocket_ticket_ttl_seconds,
        )
        return ticket

    async def consume_websocket_ticket(self, ticket: str) -> dict[str, str] | None:
        raw = await self.redis.eval(
            TAKE_TICKET_SCRIPT, 1, f"ws-ticket:{credential_digest(ticket)}"
        )
        if not raw:
            return None
        return json.loads(raw)

    async def participant_for_digest(
        self, code: str, participant_id: str, digest: str
    ) -> RoomParticipant | None:
        mapped_id = await self.redis.hget(self._sessions_key(code), digest)
        if mapped_id != participant_id:
            return None
        raw_member = await self.redis.hget(self._participants_key(code), participant_id)
        if not raw_member:
            return None
        return RoomParticipant.model_validate_json(raw_member)

    async def set_online(
        self, code: str, participant_id: str, is_online: bool
    ) -> RoomParticipant | None:
        raw_member = await self.redis.hget(self._participants_key(code), participant_id)
        if not raw_member:
            return None
        participant = RoomParticipant.model_validate_json(raw_member).model_copy(
            update={"is_online": is_online}
        )
        await self.redis.hset(
            self._participants_key(code),
            participant_id,
            participant.model_dump_json(by_alias=True),
        )
        return participant

    async def update_permissions(
        self,
        code: str,
        caller_id: str,
        target_id: str,
        permissions: ParticipantPermission,
        role: ParticipantRole | None,
    ) -> RoomParticipant:
        result = await self.redis.eval(
            UPDATE_PERMISSIONS_SCRIPT,
            2,
            self._meta_key(code),
            self._participants_key(code),
            caller_id,
            target_id,
            permissions.model_dump_json(by_alias=True),
            role.value if role else "",
        )
        code_result = int(result[0])
        await self._raise_script_error(code, code_result)
        return RoomParticipant.model_validate_json(result[1])

    async def update_room_policy(
        self, code: str, caller_id: str, policy: PlaybackPermission
    ) -> None:
        code_result = int(
            await self.redis.eval(
                UPDATE_POLICY_SCRIPT,
                2,
                self._meta_key(code),
                self._participants_key(code),
                caller_id,
                policy.value,
            )
        )
        await self._raise_script_error(code, code_result)

    async def update_playback(
        self,
        code: str,
        participant_id: str,
        status: str,
        position_ms: int,
        playback_rate: float,
    ) -> PlaybackState:
        result = await self.redis.eval(
            UPDATE_PLAYBACK_SCRIPT,
            2,
            self._meta_key(code),
            self._participants_key(code),
            participant_id,
            status,
            position_ms,
            playback_rate,
            datetime.now(UTC).isoformat(),
        )
        code_result = int(result[0])
        await self._raise_script_error(code, code_result)
        return PlaybackState.model_validate_json(result[1])

    async def publish_if_allowed(
        self, code: str, participant_id: str, permission: str, event: dict[str, Any]
    ) -> None:
        result = int(
            await self.redis.eval(
                PUBLISH_IF_ALLOWED_SCRIPT,
                2,
                self._participants_key(code),
                self._channel(code),
                participant_id,
                permission,
                json.dumps(event, separators=(",", ":")),
            )
        )
        await self._raise_script_error(code, result)

    async def publish_event(self, code: str, event: dict[str, Any]) -> None:
        await self.redis.publish(self._channel(code), json.dumps(event, separators=(",", ":")))

    async def leave_room(
        self, code: str, participant: RoomParticipant, credential: str
    ) -> str:
        result = int(
            await self.redis.eval(
                LEAVE_ROOM_SCRIPT,
                3,
                self._meta_key(code),
                self._participants_key(code),
                self._sessions_key(code),
                participant.id,
                credential_digest(credential),
            )
        )
        await self._raise_script_error(code, result)
        return "ended" if result == 2 else "left"

    async def allow_request(
        self, action: str, client_address: str, limit: int
    ) -> None:
        count = int(
            await self.redis.eval(
                RATE_LIMIT_SCRIPT,
                1,
                rate_limit_key(action, client_address),
                self.settings.rate_limit_window_seconds,
            )
        )
        if count > limit:
            raise ApiError(429, "rate_limited", "Too many requests. Try again shortly.")

    async def _raise_missing_room(self, code: str) -> None:
        if await self.redis.exists(self._tombstone_key(code)):
            raise ApiError(410, "room_expired", "This room has expired.")
        raise ApiError(404, "room_not_found", "No active room was found with that code.")

    async def _raise_script_error(self, code: str, result: int) -> None:
        if result == -404:
            await self._raise_missing_room(code)
        if result == -401:
            raise ApiError(401, "invalid_session", "A valid room session is required.")
        if result == -403:
            raise ApiError(403, "permission_denied", "You are not allowed to perform this action.")
        if result == -400:
            raise ApiError(400, "invalid_target", "The host participant cannot be changed.")
