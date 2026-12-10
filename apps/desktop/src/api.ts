import type {
  LiveKitTokenResponse,
  Room,
  RoomParticipant,
} from "@stream-kwik/shared";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:4000"
).replace(/\/+$/, "");

export type HostSession = {
  room: Room;
  participant: RoomParticipant;
  sessionCredential: string;
};

async function request<T>(
  path: string,
  options: RequestInit = {},
  credential?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "The Stream Kwik API could not be reached. Start Redis and FastAPI, then try again.",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error !== null &&
      "message" in body.error &&
      typeof body.error.message === "string"
        ? body.error.message
        : "The request could not be completed.";
    throw new Error(message);
  }
  return body as T;
}

export function createHostRoom(name: string) {
  return request<HostSession>("/api/v1/rooms", {
    method: "POST",
    body: JSON.stringify({
      name,
      participantLimit: 6,
      playbackPermission: "host",
    }),
  });
}

export function requestLiveKitToken(roomCode: string, credential: string) {
  return request<LiveKitTokenResponse>(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/livekit-token`,
    { method: "POST" },
    credential,
  );
}

export async function requestWebSocketTicket(
  roomCode: string,
  credential: string,
) {
  const result = await request<{ ticket: string }>(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/websocket-ticket`,
    { method: "POST" },
    credential,
  );
  return result.ticket;
}

export function getRoomWebSocketUrl(roomCode: string) {
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `/api/v1/rooms/${encodeURIComponent(roomCode)}/ws`;
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function leaveHostRoom(roomCode: string, credential: string) {
  return request<{ status: "left" | "ended" }>(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/leave`,
    { method: "POST" },
    credential,
  );
}
