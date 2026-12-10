import jwt


def test_livekit_token_is_room_scoped_and_permission_limited(api_client):
    client, _ = api_client
    app = client.app
    app.state.settings.livekit_url = "wss://livekit.example.test"
    app.state.settings.livekit_api_key = "test-key"
    app.state.settings.livekit_api_secret = "test-secret-with-adequate-length"
    created = client.post(
        "/api/v1/rooms",
        json={"name": "Voice room", "participantLimit": 6},
    ).json()
    token_response = client.post(
        f"/api/v1/rooms/{created['room']['code']}/livekit-token",
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )

    assert token_response.status_code == 200
    token = token_response.json()["token"]
    claims = jwt.decode(token, "test-secret-with-adequate-length", algorithms=["HS256"])
    assert claims["sub"] == created["participant"]["id"]
    assert claims["video"]["room"] == created["room"]["id"]
    assert claims["video"]["roomJoin"] is True
    assert claims["video"]["canPublish"] is True
    assert set(claims["video"]["canPublishSources"]) == {
        "camera",
        "microphone",
        "unknown",
        "screen_share",
        "screen_share_audio",
    }


def test_member_livekit_token_cannot_publish_movie_tracks(api_client):
    client, _ = api_client
    app = client.app
    app.state.settings.livekit_url = "wss://livekit.example.test"
    app.state.settings.livekit_api_key = "test-key"
    app.state.settings.livekit_api_secret = "test-secret-with-adequate-length"
    created = client.post("/api/v1/rooms", json={"name": "Private"}).json()
    member = client.post(
        f"/api/v1/rooms/{created['room']['code']}/join",
        json={"displayName": "Guest"},
    ).json()
    response = client.post(
        f"/api/v1/rooms/{created['room']['code']}/livekit-token",
        headers={"Authorization": f"Bearer {member['sessionCredential']}"},
    )

    assert response.status_code == 200
    claims = jwt.decode(
        response.json()["token"],
        "test-secret-with-adequate-length",
        algorithms=["HS256"],
    )
    assert claims["video"]["canPublish"] is True
    assert set(claims["video"]["canPublishSources"]) == {"camera", "microphone"}
    assert "unknown" not in claims["video"]["canPublishSources"]


def test_livekit_token_requires_room_authorization(api_client):
    client, _ = api_client
    created = client.post("/api/v1/rooms", json={"name": "Private"}).json()
    response = client.post(f"/api/v1/rooms/{created['room']['code']}/livekit-token")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_livekit_token_requires_configured_service(api_client):
    client, _ = api_client
    created = client.post("/api/v1/rooms", json={"name": "Private"}).json()
    response = client.post(
        f"/api/v1/rooms/{created['room']['code']}/livekit-token",
        headers={"Authorization": f"Bearer {created['sessionCredential']}"},
    )

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "livekit_not_configured"
