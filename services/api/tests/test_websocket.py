from starlette.websockets import WebSocketDisconnect


def test_websocket_requires_a_single_use_authenticated_ticket(api_client):
    client, _ = api_client
    created = client.post("/api/v1/rooms", json={"name": "Socket room"}).json()
    code = created["room"]["code"]
    ticket_response = client.post(
        f"/api/v1/rooms/{code}/websocket-ticket",
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )
    ticket = ticket_response.json()["ticket"]

    with client.websocket_connect(
        f"/api/v1/rooms/{code}/ws",
        subprotocols=["streamkwik.v1", f"ticket.{ticket}"],
    ) as websocket:
        event = websocket.receive_json()
        assert event["type"] in {"participant.updated", "room.state"}
        if event["type"] != "room.state":
            event = websocket.receive_json()
        assert event["type"] == "room.state"
        assert event["room"]["code"] == code

    replay = client.websocket_connect(
        f"/api/v1/rooms/{code}/ws",
        subprotocols=["streamkwik.v1", f"ticket.{ticket}"],
    )
    try:
        with replay:
            raise AssertionError("A consumed WebSocket ticket must not be reusable.")
    except WebSocketDisconnect as error:
        assert error.code == 4401


def test_websocket_rejects_unauthorized_playback_event(api_client):
    client, _ = api_client
    created = client.post(
        "/api/v1/rooms",
        json={"name": "Socket room", "playbackPermission": "host"},
    ).json()
    code = created["room"]["code"]
    member = client.post(
        f"/api/v1/rooms/{code}/join",
        json={"displayName": "Member"},
    ).json()
    permissions = member["participant"]["permissions"]
    permissions["playbackControl"] = True
    permissions["seek"] = True
    permissions["playbackRate"] = True
    grant_response = client.patch(
        f"/api/v1/rooms/{code}/participants/{member['participant']['id']}/permissions",
        json={"permissions": permissions},
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )
    assert grant_response.status_code == 200
    ticket_response = client.post(
        f"/api/v1/rooms/{code}/websocket-ticket",
        headers={"Authorization": f"Bearer {member['sessionCredential']}"},
    )
    ticket = ticket_response.json()["ticket"]
    with client.websocket_connect(
        f"/api/v1/rooms/{code}/ws",
        subprotocols=["streamkwik.v1", f"ticket.{ticket}"],
    ) as websocket:
        initial = websocket.receive_json()
        assert initial["type"] == "room.state"
        guest = next(
            participant
            for participant in initial["room"]["participants"]
            if participant["id"] == member["participant"]["id"]
        )
        assert guest["permissions"]["playbackControl"] is True
        websocket.send_json(
            {
                "type": "playback.update",
                "status": "playing",
                "positionMs": 0,
                "playbackRate": 1,
            }
        )
        response = websocket.receive_json()
        while response["type"] != "error":
            response = websocket.receive_json()
        assert response["type"] == "error"
        assert response["error"]["code"] == "permission_denied"


def test_playback_policy_updates_reach_connected_guests_and_allow_control(api_client):
    client, _ = api_client
    created = client.post(
        "/api/v1/rooms",
        json={"name": "Socket room", "playbackPermission": "host"},
    ).json()
    code = created["room"]["code"]
    member = client.post(
        f"/api/v1/rooms/{code}/join",
        json={"displayName": "Member"},
    ).json()
    ticket_response = client.post(
        f"/api/v1/rooms/{code}/websocket-ticket",
        headers={"Authorization": f"Bearer {member['sessionCredential']}"},
    )
    ticket = ticket_response.json()["ticket"]

    with client.websocket_connect(
        f"/api/v1/rooms/{code}/ws",
        subprotocols=["streamkwik.v1", f"ticket.{ticket}"],
    ) as websocket:
        initial = websocket.receive_json()
        while initial["type"] != "room.state":
            initial = websocket.receive_json()
        initial_guest = next(
            participant
            for participant in initial["room"]["participants"]
            if participant["id"] == member["participant"]["id"]
        )
        assert initial_guest["permissions"]["playbackControl"] is False

        updated = client.patch(
            f"/api/v1/rooms/{code}/policy",
            json={"playbackPermission": "all"},
            headers={"Authorization": f"Bearer {created['sessionCredential']}"},
        )
        assert updated.status_code == 200

        event = websocket.receive_json()
        while event["type"] != "room.state":
            event = websocket.receive_json()
        updated_guest = next(
            participant
            for participant in event["room"]["participants"]
            if participant["id"] == member["participant"]["id"]
        )
        assert updated_guest["permissions"]["playbackControl"] is True
        assert updated_guest["permissions"]["seek"] is True
        assert updated_guest["permissions"]["playbackRate"] is True

        websocket.send_json(
            {
                "type": "playback.update",
                "status": "playing",
                "positionMs": 10000,
                "playbackRate": 1.25,
            }
        )
        event = websocket.receive_json()
        while event["type"] != "playback.updated":
            event = websocket.receive_json()
        assert event["playbackState"]["status"] == "playing"
        assert event["playbackState"]["positionMs"] == 10000
        assert event["playbackState"]["playbackRate"] == 1.25


def test_websocket_rejects_missing_ticket(api_client):
    client, _ = api_client
    created = client.post("/api/v1/rooms", json={"name": "Socket room"}).json()

    try:
        with client.websocket_connect(
            f"/api/v1/rooms/{created['room']['code']}/ws",
            subprotocols=["streamkwik.v1"],
        ):
            raise AssertionError("WebSocket without a ticket should not connect.")
    except WebSocketDisconnect as error:
        assert error.code == 4401
