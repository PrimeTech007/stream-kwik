import asyncio

from app.core.config import Settings
from app.schemas.contracts import ParticipantPermission, ParticipantRole, RoomParticipant
from app.services.livekit import apply_livekit_permissions


def test_active_participant_livekit_grants_are_updated(monkeypatch):
    participant = RoomParticipant(
        id="fc0d59e7-bc13-41ca-9fb0-68c70d8a1f27",
        display_name="Guest",
        avatar="film",
        role=ParticipantRole.MEMBER,
        permissions=ParticipantPermission(
            camera=False,
            microphone=False,
            push_to_talk=True,
            playback_control=False,
            seek=False,
            playback_rate=False,
            reactions=True,
            chat=True,
            screen_share=False,
        ),
        is_online=True,
        joined_at="2026-12-10T07:00:00+00:00",
    )
    updated = {}

    class FakeRoomService:
        async def list_participants(self, request):
            assert request.room == "room-id"
            return type(
                "Participants",
                (),
                {
                    "participants": [
                        type("ActiveParticipant", (), {"identity": participant.id})()
                    ]
                },
            )()

        async def update_participant(self, request):
            updated["request"] = request

    class FakeLiveKitClient:
        room = FakeRoomService()

        async def aclose(self):
            updated["closed"] = True

    monkeypatch.setattr(
        "app.services.livekit.livekit_api.LiveKitAPI",
        lambda *_args, **_kwargs: FakeLiveKitClient(),
    )

    asyncio.run(
        apply_livekit_permissions(
            Settings(
                _env_file=None,
                livekit_url="wss://livekit.example.test",
                livekit_api_key="test-key",
                livekit_api_secret="test-secret",
            ),
            "room-id",
            participant,
        )
    )

    request = updated["request"]
    assert request.identity == participant.id
    assert request.permission.can_publish is False
    assert request.permission.can_subscribe is True
    assert list(request.permission.can_publish_sources) == []
    assert updated["closed"] is True


def test_livekit_permission_sync_is_skipped_when_not_configured():
    participant = RoomParticipant(
        id="fc0d59e7-bc13-41ca-9fb0-68c70d8a1f27",
        display_name="Guest",
        avatar="film",
        role=ParticipantRole.MEMBER,
        permissions=ParticipantPermission(),
        is_online=True,
        joined_at="2026-12-10T07:00:00+00:00",
    )

    asyncio.run(
        apply_livekit_permissions(
            Settings(_env_file=None),
            "room-id",
            participant,
        )
    )
