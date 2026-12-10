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
    created = client.post("/api/v1/rooms", json={"name": "Socket room"}).json()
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
        assert initial["type"] == "room.state"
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
