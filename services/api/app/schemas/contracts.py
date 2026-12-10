from datetime import datetime
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class ContractModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ParticipantRole(StrEnum):
    HOST = "HOST"
    CO_HOST = "CO_HOST"
    MEMBER = "MEMBER"


class RoomStatus(StrEnum):
    WAITING = "WAITING"
    PLAYING = "PLAYING"
    PAUSED = "PAUSED"
    ENDED = "ENDED"


class PlaybackPermission(StrEnum):
    HOST = "host"
    ALL = "all"


class ParticipantPermission(ContractModel):
    camera: bool = True
    microphone: bool = True
    movie_share: bool = False
    push_to_talk: bool = True
    playback_control: bool = False
    seek: bool = False
    playback_rate: bool = False
    reactions: bool = True
    chat: bool = True
    screen_share: bool = False


class PlaybackState(ContractModel):
    status: Literal["idle", "playing", "paused"] = "idle"
    position_ms: int = Field(default=0, ge=0)
    playback_rate: float = Field(default=1.0, ge=0.25, le=4.0)
    updated_at: datetime
    updated_by: str | None = None
    version: int = Field(default=0, ge=0)


class RoomCreationRequest(ContractModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=48)]
    privacy: Literal["private"] = "private"
    participant_limit: int = Field(default=6, ge=2, le=6)
    playback_permission: PlaybackPermission = PlaybackPermission.HOST


class RoomJoinRequest(ContractModel):
    display_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)
    ]
    avatar: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)] = (
        "film"
    )


class RoomParticipant(ContractModel):
    id: str
    display_name: str
    avatar: str
    role: ParticipantRole
    permissions: ParticipantPermission
    is_online: bool
    joined_at: datetime


class Room(ContractModel):
    id: str
    code: str
    name: str
    status: RoomStatus
    host_participant_id: str
    participant_limit: int
    playback_permission: PlaybackPermission
    created_at: datetime
    expires_at: datetime
    playback_state: PlaybackState
    participants: list[RoomParticipant]


class RoomSessionResponse(ContractModel):
    room: Room
    participant: RoomParticipant
    session_credential: str | None = None


class ParticipantResponse(ContractModel):
    participant: RoomParticipant


class RoomResponse(ContractModel):
    room: Room


class ParticipantsResponse(ContractModel):
    participants: list[RoomParticipant]


class PermissionsUpdateRequest(ContractModel):
    permissions: ParticipantPermission
    role: Literal[ParticipantRole.CO_HOST, ParticipantRole.MEMBER] | None = None


class RoomPolicyUpdateRequest(ContractModel):
    playback_permission: PlaybackPermission


class LeaveResponse(ContractModel):
    status: Literal["left", "ended"]


class LiveKitTokenResponse(ContractModel):
    url: str
    token: str
    expires_at: datetime


class WebSocketTicketResponse(ContractModel):
    ticket: str
    expires_in_seconds: int


class ErrorDetail(ContractModel):
    code: str
    message: str
    details: list[dict[str, str]] | None = None


class ErrorResponse(ContractModel):
    error: ErrorDetail


class PlaybackUpdateEvent(ContractModel):
    type: Literal["playback.update"]
    status: Literal["playing", "paused"]
    position_ms: int = Field(ge=0)
    playback_rate: float = Field(ge=0.25, le=4.0)


class ChatSendEvent(ContractModel):
    type: Literal["chat.send"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class ReactionSendEvent(ContractModel):
    type: Literal["reaction.send"]
    reaction: Literal["👍", "❤️", "😂", "👏", "😮", "😭", "🔥"]


ClientRoomEvent = Annotated[
    PlaybackUpdateEvent | ChatSendEvent | ReactionSendEvent,
    Field(discriminator="type"),
]

