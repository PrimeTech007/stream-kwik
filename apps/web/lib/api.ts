import type {
  Room,
  RoomJoinRequest,
  RoomParticipant,
} from "@stream-kwik/shared";
import type { CreateRoomSettings } from "@stream-kwik/validation";
import {
  roomCreationRequestSchema,
  participantsResponseSchema,
  roomResponseSchema,
  roomSessionResponseSchema,
  liveKitTokenResponseSchema,
} from "@stream-kwik/validation";
import type { LiveKitTokenResponse } from "@stream-kwik/shared";

function getApiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (typeof window === "undefined") {
    if (configured) return new URL(configured).origin;
    const deploymentHost = process.env.VERCEL_URL?.trim();
    if (deploymentHost) return new URL(`https://${deploymentHost}`).origin;
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL is required for server-side API requests.",
    );
  }

  const pageUrl = new URL(window.location.href);
  if (!configured) {
    pageUrl.port = process.env.NODE_ENV === "development" ? "4000" : "";
    return pageUrl.origin;
  }

  const apiUrl = new URL(configured);
  const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1"]);
  if (
    loopbackHosts.has(apiUrl.hostname) &&
    !loopbackHosts.has(pageUrl.hostname)
  ) {
    apiUrl.protocol = pageUrl.protocol;
    apiUrl.hostname = pageUrl.hostname;
  }
  return apiUrl.origin;
}

export type RoomSession = {
  room: Room;
  participant: RoomParticipant;
  sessionCredential?: string | null;
};

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
  };
};

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

function sessionStorageKey(roomCode: string) {
  return `stream-kwik:room-session:${roomCode.toUpperCase()}`;
}

function participantStorageKey(roomCode: string) {
  return `stream-kwik:room-participant:${roomCode.toUpperCase()}`;
}

function getStoredCredential(roomCode: string): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(sessionStorageKey(roomCode));
}

function storeParticipantId(roomCode: string, participantId: string) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(participantStorageKey(roomCode), participantId);
}

function storeCredential(
  roomCode: string,
  credential: string | null | undefined,
) {
  if (typeof window === "undefined" || !credential) return;
  window.sessionStorage.setItem(sessionStorageKey(roomCode), credential);
}

function clearStoredCredential(roomCode: string) {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(sessionStorageKey(roomCode));
    window.sessionStorage.removeItem(participantStorageKey(roomCode));
  }
}

async function requestJson(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiClientError(
      "Room services could not be reached. Check your connection and try again.",
      "api_unavailable",
      0,
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = payload as ApiErrorBody | null;
    throw new ApiClientError(
      body?.error?.message ?? "The request could not be completed.",
      body?.error?.code ?? "request_failed",
      response.status,
    );
  }
  return payload;
}

function authorizationHeaders(roomCode: string, credential?: string | null) {
  const token = credential ?? getStoredCredential(roomCode);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function createRoom(
  input: CreateRoomSettings,
): Promise<RoomSession> {
  const validatedInput = roomCreationRequestSchema.parse(input);
  const payload = await requestJson("/api/v1/rooms", {
    method: "POST",
    body: JSON.stringify(validatedInput),
  });
  const result = roomSessionResponseSchema.parse(payload);
  storeCredential(result.room.code, result.sessionCredential);
  storeParticipantId(result.room.code, result.participant.id);
  return result;
}

export async function joinRoom(
  roomCode: string,
  input: RoomJoinRequest,
): Promise<RoomSession> {
  const code = roomCode.trim().toUpperCase();
  const existingCredential = getStoredCredential(code);

  try {
    const result = await joinRoomRequest(code, input, existingCredential);
    storeCredential(code, result.sessionCredential ?? existingCredential);
    storeParticipantId(code, result.participant.id);
    return result;
  } catch (error) {
    if (
      existingCredential &&
      error instanceof ApiClientError &&
      error.code === "invalid_session"
    ) {
      clearStoredCredential(code);
      const result = await joinRoomRequest(code, input, null);
      storeCredential(code, result.sessionCredential);
      storeParticipantId(code, result.participant.id);
      return result;
    }
    throw error;
  }
}

async function joinRoomRequest(
  roomCode: string,
  input: RoomJoinRequest,
  credential: string | null,
): Promise<RoomSession> {
  const payload = await requestJson(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/join`,
    {
      method: "POST",
      headers: authorizationHeaders(roomCode, credential),
      body: JSON.stringify(input),
    },
  );
  return roomSessionResponseSchema.parse(payload);
}

export async function getRoom(roomCode: string): Promise<Room> {
  const payload = await requestJson(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}`,
    {
      headers: authorizationHeaders(roomCode),
    },
  );
  return roomResponseSchema.parse(payload).room;
}

export async function getParticipants(
  roomCode: string,
): Promise<RoomParticipant[]> {
  const payload = await requestJson(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/participants`,
    { headers: authorizationHeaders(roomCode) },
  );
  return participantsResponseSchema.parse(payload).participants;
}

export async function leaveRoom(roomCode: string): Promise<void> {
  await requestJson(`/api/v1/rooms/${encodeURIComponent(roomCode)}/leave`, {
    method: "POST",
    headers: authorizationHeaders(roomCode),
  });
  clearStoredCredential(roomCode);
}

export async function createWebSocketTicket(roomCode: string): Promise<string> {
  const payload = await requestJson(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/websocket-ticket`,
    { method: "POST", headers: authorizationHeaders(roomCode) },
  );
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("ticket" in payload) ||
    typeof payload.ticket !== "string"
  ) {
    throw new ApiClientError(
      "The server returned an invalid WebSocket ticket.",
      "invalid_response",
      502,
    );
  }
  return payload.ticket;
}

export async function getLiveKitToken(
  roomCode: string,
): Promise<LiveKitTokenResponse> {
  const payload = await requestJson(
    `/api/v1/rooms/${encodeURIComponent(roomCode)}/livekit-token`,
    {
      method: "POST",
      headers: authorizationHeaders(roomCode),
    },
  );
  return liveKitTokenResponseSchema.parse(payload);
}

export function getRoomWebSocketUrl(roomCode: string) {
  const url = new URL(getApiBaseUrl());
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `/api/v1/rooms/${encodeURIComponent(roomCode)}/ws`;
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function getRoomCredential(roomCode: string) {
  return getStoredCredential(roomCode);
}

export function getRoomParticipantId(roomCode: string) {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(participantStorageKey(roomCode));
}
