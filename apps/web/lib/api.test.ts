import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  createRoom,
  getRoomParticipantId,
  getRoomWebSocketUrl,
  joinRoom,
} from "./api";

const roomCode = "ABCD234567";
const roomId = "6cb4a7e8-17a2-4c40-a5d1-1bb261334a20";
const hostId = "fc0d59e7-bc13-41ca-9fb0-68c70d8a1f27";
const roomPayload = {
  id: roomId,
  code: roomCode,
  name: "Movie night",
  status: "WAITING",
  hostParticipantId: hostId,
  participantLimit: 6,
  playbackPermission: "host",
  createdAt: "2026-12-10T07:00:00+00:00",
  expiresAt: "2026-12-10T13:00:00+00:00",
  playbackState: {
    status: "idle",
    positionMs: 0,
    playbackRate: 1,
    updatedAt: "2026-12-10T07:00:00+00:00",
    updatedBy: null,
    version: 0,
  },
  participants: [
    {
      id: hostId,
      displayName: "Host",
      avatar: "film",
      role: "HOST",
      permissions: {
        camera: true,
        microphone: true,
        movieShare: true,
        pushToTalk: true,
        playbackControl: true,
        seek: true,
        playbackRate: true,
        reactions: true,
        chat: true,
        screenShare: true,
      },
      isOnline: true,
      joinedAt: "2026-12-10T07:00:00+00:00",
    },
  ],
};

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("room API client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://127.0.0.1:4000");
  });

  it("uses the website LAN host for loopback API and WebSocket defaults", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    vi.stubGlobal("window", {
      location: { href: "http://192.168.1.20:3000/rooms/join" },
    });

    expect(getRoomWebSocketUrl(roomCode)).toBe(
      `ws://192.168.1.20:4000/api/v1/rooms/${roomCode}/ws`,
    );
  });

  it("uses same-origin HTTPS and WSS in production when no API URL is set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubGlobal("window", {
      location: { href: "https://streamkwik.example/rooms/join" },
    });

    expect(getRoomWebSocketUrl(roomCode)).toBe(
      `wss://streamkwik.example/api/v1/rooms/${roomCode}/ws`,
    );
  });

  it("sends production API requests to the website origin by default", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    vi.stubGlobal("window", {
      location: { href: "https://streamkwik.example/rooms/create" },
      sessionStorage: { setItem: vi.fn() },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        room: roomPayload,
        participant: roomPayload.participants[0],
        sessionCredential: "one-time-test-session",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createRoom({
      name: "Movie night",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://streamkwik.example/api/v1/rooms",
    );
  });

  it("sends a validated create-room request to the configured API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response(
        {
          room: roomPayload,
          participant: roomPayload.participants[0],
          sessionCredential: "one-time-test-session",
        },
        201,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createRoom({
      name: "Movie night",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/rooms");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      name: "Movie night",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    });
  });

  it("stores the server-issued participant id for host UI role selection", async () => {
    const storedValues = new Map<string, string>();
    vi.stubGlobal("window", {
      location: { href: "http://localhost:3000/rooms/create" },
      sessionStorage: {
        setItem: (key: string, value: string) => storedValues.set(key, value),
        getItem: (key: string) => storedValues.get(key) ?? null,
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        response({
          room: roomPayload,
          participant: roomPayload.participants[0],
          sessionCredential: "one-time-test-session",
        }),
      ),
    );

    await createRoom({
      name: "Movie night",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    });

    expect(getRoomParticipantId(roomCode)).toBe(hostId);
  });

  it("sends the guest display name and avatar to the room-code join endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        room: {
          ...roomPayload,
          participants: [
            ...roomPayload.participants,
            {
              ...roomPayload.participants[0],
              id: "654c31c2-9e90-4ce2-a029-67df5cc75bac",
              displayName: "Alex",
              role: "MEMBER",
            },
          ],
        },
        participant: {
          ...roomPayload.participants[0],
          id: "654c31c2-9e90-4ce2-a029-67df5cc75bac",
          displayName: "Alex",
          role: "MEMBER",
        },
        sessionCredential: "guest-session",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await joinRoom("abcd234567", { displayName: "Alex", avatar: "popcorn" });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain(
      `/api/v1/rooms/${roomCode}/join`,
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      displayName: "Alex",
      avatar: "popcorn",
    });
  });

  it("surfaces API room-full errors without a success-shaped fallback", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          response(
            { error: { code: "room_full", message: "This room is full." } },
            409,
          ),
        ),
    );

    await expect(
      joinRoom(roomCode, { displayName: "Alex", avatar: "film" }),
    ).rejects.toMatchObject<ApiClientError>({
      name: "ApiClientError",
      code: "room_full",
      status: 409,
      message: "This room is full.",
    });
  });
});
