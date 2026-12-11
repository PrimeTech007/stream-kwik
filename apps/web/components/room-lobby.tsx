"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Link2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { RoomSocialPanel } from "@/components/room-social-panel";
import { Brand } from "@/components/brand";
import { LiveKitGuestMedia } from "@/components/livekit-guest-media";
import { LiveKitHostMedia } from "@/components/livekit-host-media";
import { Button } from "@/components/ui/button";
import {
  ApiClientError,
  createWebSocketTicket,
  getRoom,
  getRoomParticipantId,
  getRoomWebSocketUrl,
  leaveRoom,
} from "@/lib/api";
import type { Room, RoomEvent } from "@stream-kwik/shared";
import { roomEventSchema } from "@stream-kwik/validation";

type RoomLobbyProps = {
  roomId: string;
};

export function RoomLobby({ roomId }: RoomLobbyProps) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [chatMessages, setChatMessages] = useState<Extract<RoomEvent, { type: "chat.message" }>[]>([]);
  const [roomReactions, setRoomReactions] = useState<Extract<RoomEvent, { type: "reaction.received" }>[]>([]);
  const [connectionState, setConnectionState] = useState<
    "connecting" | "connected" | "reconnecting" | "failed"
  >("connecting");
  const [roomError, setRoomError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [localParticipantId, setLocalParticipantId] = useState<string | null>(
    null,
  );
  const [participantSessionLoaded, setParticipantSessionLoaded] =
    useState(false);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setChatMessages([]);
    setRoomReactions([]);
    setParticipantSessionLoaded(false);
    setLocalParticipantId(getRoomParticipantId(roomId));
    setParticipantSessionLoaded(true);
  }, [roomId]);

  const applyRoomEvent = useCallback((event: RoomEvent) => {
    if (event.type === "chat.message") {
      setChatMessages((messages) => [...messages.slice(-99), event]);
      return;
    }
    if (event.type === "reaction.received") {
      setRoomReactions((reactions) => [...reactions.slice(-19), event]);
      return;
    }
    setRoom((current) => {
      if (!current) return current;
      switch (event.type) {
        case "room.state":
          return event.room.playbackState.version <
            current.playbackState.version
            ? {
                ...event.room,
                playbackState: current.playbackState,
              }
            : event.room;
        case "participant.joined":
        case "participant.updated":
          return {
            ...current,
            participants: [
              ...current.participants.filter(
                (item) => item.id !== event.participant.id,
              ),
              event.participant,
            ].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt)),
          };
        case "participant.left":
          return {
            ...current,
            participants: current.participants.filter(
              (item) => item.id !== event.participantId,
            ),
          };
        case "playback.updated":
          return event.playbackState.version <= current.playbackState.version
            ? current
            : { ...current, playbackState: event.playbackState };
        case "room.ended":
          return { ...current, status: "ENDED" };

      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let reconnectAttempt = 0;

    function scheduleReconnect() {
      const baseDelay = Math.min(1000 * 2 ** reconnectAttempt, 30_000);
      reconnectAttempt += 1;
      const jitter = Math.floor(Math.random() * Math.min(baseDelay / 4, 1_000));
      retryTimer = window.setTimeout(() => void connect(), baseDelay + jitter);
    }

    async function connect() {
      setConnectionState("connecting");
      setRoomError("");
      try {
        const snapshot = await getRoom(roomId);
        if (!active) return;
        setRoom(snapshot);
        const ticket = await createWebSocketTicket(roomId);
        if (!active) return;
        socket = new WebSocket(getRoomWebSocketUrl(roomId), [
          "streamkwik.v1",
          `ticket.${ticket}`,
        ]);
        socketRef.current = socket;
        socket.onopen = () => {
          reconnectAttempt = 0;
          setConnectionState("connected");
          setRoomError("");
        };
        socket.onmessage = (message) => {
          let payload: unknown;
          try {
            payload = JSON.parse(message.data);
          } catch {
            setRoomError(
              "A room update could not be read. Reconnect to refresh.",
            );
            return;
          }
          if (
            typeof payload === "object" &&
            payload !== null &&
            "type" in payload &&
            payload.type === "error" &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
          ) {
            setRoomError(payload.error.message);
            return;
          }
          const parsed = roomEventSchema.safeParse(payload);
          if (parsed.success) applyRoomEvent(parsed.data);
        };
        socket.onerror = () => socket?.close();
        socket.onclose = () => {
          if (!active) return;
          setConnectionState("reconnecting");
          scheduleReconnect();
        };
      } catch (error) {
        if (!active) return;
        setConnectionState("failed");
        const permanent =
          error instanceof ApiClientError &&
          [401, 403, 404, 410].includes(error.status);
        setRoomError(
          error instanceof ApiClientError
            ? error.message
            : "Room services could not be reached. Please try again.",
        );
        if (!permanent) {
          scheduleReconnect();
        }
      }
    }

    void connect();
    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      socket?.close();
      socketRef.current = null;
    };
  }, [applyRoomEvent, roomId]);

  const sendPlaybackUpdate = useCallback(
    (
      status: "playing" | "paused",
      positionMs: number,
      playbackRate: number,
    ) => {
      const currentSocket = socketRef.current;
      if (!currentSocket || currentSocket.readyState !== WebSocket.OPEN) {
        setActionNotice(
          "Room control is reconnecting. Try again when connected.",
        );
        return;
      }
      currentSocket.send(
        JSON.stringify({
          type: "playback.update",
          status,
          positionMs: Math.max(0, Math.round(positionMs)),
          playbackRate,
        }),
      );
    },
    [],
  );
  const sendSocialEvent = useCallback((payload: Record<string, string>) => {
    const currentSocket = socketRef.current;
    if (!currentSocket || currentSocket.readyState !== WebSocket.OPEN) {
      setActionNotice("Chat and reactions are unavailable while reconnecting.");
      return false;
    }
    currentSocket.send(JSON.stringify(payload));
    return true;
  }, []);

  const isHost = Boolean(
    room && localParticipantId && room.hostParticipantId === localParticipantId,
  );
  const localParticipant = room?.participants.find(
    (participant) => participant.id === localParticipantId,
  );

  async function copyInvitation() {
    setActionNotice("");
    try {
      const inviteUrl = new URL("/rooms/join", window.location.origin);
      inviteUrl.searchParams.set("roomCode", room?.code ?? roomId);
      await navigator.clipboard.writeText(inviteUrl.toString());
      setActionNotice("Invitation link copied.");
    } catch {
      setActionNotice(
        "Could not copy the invitation. Share the room code instead.",
      );
    }
  }

  async function handleLeaveRoom() {
    setLeaving(true);
    setActionNotice("");
    try {
      await leaveRoom(room?.code ?? roomId);
      router.push("/dashboard");
    } catch (error) {
      setActionNotice(
        error instanceof ApiClientError
          ? error.message
          : "The room could not be left. Try again.",
      );
      setLeaving(false);
    }
  }

  return (
    <div className="sk-room-shell flex flex-col">
      <header className="sk-room-header">
        <div className="mx-auto hidden min-h-20 max-w-7xl items-center justify-between gap-6 px-6 py-3 lg:flex">
          <div className="flex min-w-0 items-center gap-5">
            <Brand />
            <div className="min-w-0 border-l border-border pl-5">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-heading text-xl font-semibold">
                  {room?.name ?? "Room"}
                </h1>
                <span className="max-w-40 truncate rounded border border-border bg-background px-2 py-1 font-mono text-xs text-text-secondary">
                  {room?.code ?? roomId}
                </span>
              </div>
              <p className="mt-1 text-sm text-text-secondary">
                {connectionState === "connected"
                  ? "Room connected"
                  : connectionState === "reconnecting"
                    ? "Reconnecting to room…"
                    : connectionState === "failed"
                      ? "Room connection unavailable"
                      : "Connecting to room…"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Button
              variant="outline"
              size="lg"
              disabled={!room}
              onClick={() => void copyInvitation()}
            >
              <Link2 data-icon="inline-start" />
              Copy invite
            </Button>
            <Button
              variant="ghost"
              size="lg"
              disabled={leaving}
              onClick={() => void handleLeaveRoom()}
            >
              {leaving ? "Leaving…" : "Leave"}
            </Button>
          </div>
        </div>

        <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              aria-label="Back to dashboard"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-foreground hover:bg-background"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-base font-semibold">
                {room?.name ?? "Room"}
              </h1>
              <p className="truncate font-mono text-xs text-text-secondary">
                {room?.code ?? roomId}
              </p>
            </div>
          </div>
          <ThemeToggle />
          <Button
            variant="secondary"
            size="lg"
            disabled={!room}
            onClick={() => void copyInvitation()}
            aria-label="Copy invitation link"
          >
            <Link2 data-icon="inline-start" />
            Invite
          </Button>
        </div>
      </header>

      <main className="sk-room-main">
        <div className="sk-room-stage">
          {roomError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {roomError}
            </p>
          )}
          {actionNotice && (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-secondary"
            >
              {actionNotice}
            </p>
          )}
          <section>
            <h2 className="font-heading text-2xl font-semibold text-foreground">
              Watch together
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-text-secondary">
              Host movie, camera, and microphone tracks use separate LiveKit
              publications. The original movie stays on the host device.
            </p>
          </section>

          {room && participantSessionLoaded && isHost && localParticipant ? (
            <LiveKitHostMedia
              room={room}
              roomId={roomId}
              chatDrawer={
                <RoomSocialPanel
                  room={room}
                  localParticipantId={localParticipantId}
                  messages={chatMessages}
                  onSend={sendSocialEvent}
                  mobile
                />
              }
              participant={localParticipant}
              controlsConnected={connectionState === "connected"}
              onPlaybackUpdate={sendPlaybackUpdate}
            />
          ) : room && participantSessionLoaded && localParticipant ? (
            <LiveKitGuestMedia
              room={room}
              roomId={roomId}
              reactions={roomReactions}
              chatDrawer={
                <RoomSocialPanel
                  room={room}
                  localParticipantId={localParticipantId}
                  messages={chatMessages}
                  onSend={sendSocialEvent}
                  mobile
                />
              }
              onPlaybackUpdate={sendPlaybackUpdate}
            />
          ) : (
            <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-secondary">
              {participantSessionLoaded
                ? "This browser session is not associated with a room participant. Rejoin using the room code."
                : "Loading your secure room session…"}
            </p>
          )}

          <section className="hidden items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4 lg:flex">
            <p className="text-sm text-text-secondary">
              {room
                ? `${room.participants.length} of ${room.participantLimit} participants · ${connectionState === "connected" ? "Live updates connected" : "Live updates reconnecting"}`
                : "Loading room and participant details…"}
            </p>
            <p className="text-sm font-medium text-text-secondary">
              LiveKit media status is shown in the player above.
            </p>
          </section>
          <div className="lg:hidden">
            <RoomSocialPanel
              room={room}
              localParticipantId={localParticipantId}
              messages={chatMessages}
              onSend={sendSocialEvent}
              mobile
            />
          </div>
        </div>

        <aside className="hidden min-w-0 lg:block">
          <RoomSocialPanel
            room={room}
            localParticipantId={localParticipantId}
            messages={chatMessages}
            onSend={sendSocialEvent}
          />
        </aside>
      </main>

      <footer className="sk-mobile-action-bar">
        <p
          id="prepare-unavailable"
          className="mb-2 text-center text-xs text-text-secondary"
        >
          Room connection: {connectionState}
        </p>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          disabled={leaving}
          onClick={() => void handleLeaveRoom()}
        >
          {leaving ? "Leaving room…" : "Leave room"}
        </Button>
      </footer>
    </div>
  );
}
