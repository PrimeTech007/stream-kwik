import asyncio

import fakeredis.aioredis
import pytest

from app.core.config import Settings
from app.core.errors import ApiError
from app.repositories.redis_rooms import RedisRoomRepository
from app.schemas.contracts import RoomCreationRequest


def create_room(
    client, participant_limit: int = 6, playback_permission: str = "host"
) -> dict:
    response = client.post(
        "/api/v1/rooms",
        json={
            "name": "Movie night",
            "participantLimit": participant_limit,
            "playbackPermission": playback_permission,
        },
    )
    assert response.status_code == 201
    return response.json()


def join_room(client, room_code: str, display_name: str) -> dict:
    response = client.post(
        f"/api/v1/rooms/{room_code}/join",
        json={"displayName": display_name, "avatar": "popcorn"},
    )
    assert response.status_code == 200
    return response.json()


def test_room_creation_returns_secure_host_session_and_private_state(api_client):
    client, _ = api_client
    created = create_room(client)

    assert created["room"]["participantLimit"] == 6
    assert created["room"]["hostParticipantId"] == created["participant"]["id"]
    assert created["participant"]["role"] == "HOST"
    assert created["participant"]["permissions"]["movieShare"] is True
    assert created["sessionCredential"]
    assert len(created["room"]["code"]) == 10
    assert created["room"]["participants"] == [created["participant"]]
    assert "sessionCredential" not in created["room"]
    assert "sessionCredential" not in created["participant"]


@pytest.mark.parametrize(
    ("playback_permission", "guest_can_control"),
    [("host", False), ("all", True)],
)
def test_joined_guest_inherits_room_playback_permission(
    api_client, playback_permission: str, guest_can_control: bool
):
    client, _ = api_client
    created = create_room(client, playback_permission=playback_permission)
    member = join_room(client, created["room"]["code"], "Alex")

    host_permissions = created["participant"]["permissions"]
    guest_permissions = member["participant"]["permissions"]
    assert host_permissions["playbackControl"] is True
    assert host_permissions["seek"] is True
    assert host_permissions["playbackRate"] is True
    assert guest_permissions["playbackControl"] is guest_can_control
    assert guest_permissions["seek"] is guest_can_control
    assert guest_permissions["playbackRate"] is guest_can_control


def test_policy_update_applies_to_joined_and_future_guests(api_client):
    client, _ = api_client
    created = create_room(client)
    code = created["room"]["code"]
    existing_guest = join_room(client, code, "Existing guest")

    response = client.patch(
        f"/api/v1/rooms/{code}/policy",
        json={"playbackPermission": "all"},
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )
    updated_guest = next(
        participant
        for participant in response.json()["room"]["participants"]
        if participant["id"] == existing_guest["participant"]["id"]
    )
    future_guest = join_room(client, code, "Future guest")

    assert response.status_code == 200
    assert updated_guest["permissions"]["playbackControl"] is True
    assert updated_guest["permissions"]["seek"] is True
    assert updated_guest["permissions"]["playbackRate"] is True
    assert future_guest["participant"]["permissions"]["playbackControl"] is True
    assert future_guest["participant"]["permissions"]["seek"] is True
    assert future_guest["participant"]["permissions"]["playbackRate"] is True


def test_versioned_health_routes_are_available_through_api_prefix(api_client):
    client, _ = api_client

    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_room_code_does_not_authorize_room_access(api_client):
    client, _ = api_client
    created = create_room(client)
    response = client.get(f"/api/v1/rooms/{created['room']['code']}")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_join_is_idempotent_for_a_valid_saved_session(api_client):
    client, _ = api_client
    created = create_room(client)
    code = created["room"]["code"]
    joined = join_room(client, code, "Alex")

    resumed = client.post(
        f"/api/v1/rooms/{code}/join",
        json={"displayName": "Alex", "avatar": "popcorn"},
        headers={"Authorization": f"Bearer {joined['sessionCredential']}"},
    )

    assert resumed.status_code == 200
    assert resumed.json()["participant"]["id"] == joined["participant"]["id"]
    assert resumed.json()["sessionCredential"] is None
    assert len(resumed.json()["room"]["participants"]) == 2


def test_six_participants_are_allowed_and_seventh_is_rejected(api_client):
    client, _ = api_client
    created = create_room(client)
    code = created["room"]["code"]

    for index in range(1, 5):
        join_room(client, code, f"Guest {index}")
    sixth = join_room(client, code, "Guest 5")

    assert len(sixth["room"]["participants"]) == 6
    full = client.post(
        f"/api/v1/rooms/{code}/join",
        json={"displayName": "Guest 6", "avatar": "star"},
    )
    assert full.status_code == 409
    assert full.json()["error"]["code"] == "room_full"


def test_invalid_room_code_returns_not_found(api_client):
    client, _ = api_client
    response = client.post(
        "/api/v1/rooms/NOTAREALCODE/join",
        json={"displayName": "Alex"},
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "room_not_found"


@pytest.mark.asyncio
async def test_expired_room_returns_gone() -> None:
    redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    repository = RedisRoomRepository(
        redis,
        Settings(_env_file=None, room_ttl_seconds=60),
    )
    room, participant, credential = await repository.create_room(
        RoomCreationRequest(name="Expiring")
    )
    await redis.expire(f"room:{room.code}:meta", 1)
    await asyncio.sleep(1.05)

    with pytest.raises(ApiError, match="expired") as error:
        await repository.get_participant_for_credential(room.code, credential)

    assert error.value.code == "room_expired"
    assert participant.role.value == "HOST"
    await redis.aclose()


def test_host_can_change_permissions_but_member_cannot(api_client):
    client, _ = api_client
    created = create_room(client)
    code = created["room"]["code"]
    member = join_room(client, code, "Alex")
    assert member["participant"]["permissions"]["movieShare"] is False
    permissions = member["participant"]["permissions"]
    permissions["chat"] = False

    host_update = client.patch(
        f"/api/v1/rooms/{code}/participants/{member['participant']['id']}/permissions",
        json={"permissions": permissions, "role": "CO_HOST"},
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )
    member_update = client.patch(
        f"/api/v1/rooms/{code}/participants/{created['participant']['id']}/permissions",
        json={"permissions": permissions},
        headers={"Authorization": f"Bearer {member['sessionCredential']}"},
    )

    assert host_update.status_code == 200
    assert host_update.json()["participant"]["role"] == "CO_HOST"
    assert host_update.json()["participant"]["permissions"]["chat"] is False
    assert member_update.status_code == 403
    assert member_update.json()["error"]["code"] == "permission_denied"


def test_concurrent_admission_never_exceeds_six_members():
    async def run() -> None:
        redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
        settings = Settings(_env_file=None, room_ttl_seconds=3600)
        repository = RedisRoomRepository(redis, settings)
        room, _, _ = await repository.create_room(
            RoomCreationRequest(name="Concurrent", participant_limit=6)
        )

        async def try_join(index: int) -> bool:
            try:
                await repository.join_room(room.code, f"Guest {index}", "film", None)
            except ApiError as error:
                if error.code == "room_full":
                    return False
                raise
            return True

        results = await asyncio.gather(*(try_join(index) for index in range(10)))
        final_room = await repository.get_room(room.code)
        assert sum(results) == 5
        assert len(final_room.participants) == 6
        await redis.aclose()

    asyncio.run(run())
