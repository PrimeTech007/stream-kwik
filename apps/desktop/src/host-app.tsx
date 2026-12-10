import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Clapperboard,
  Copy,
  Mic,
  MicOff,
  Pause,
  Play,
  Video,
  X,
} from "lucide-react";
import type { PlaybackState, Room } from "@stream-kwik/shared";
import {
  LiveKitMediaSession,
  captureMovieTracks,
  type MediaConnectionState,
  type SubscribedTrack,
  Track,
} from "@stream-kwik/media";
import { roomEventSchema } from "@stream-kwik/validation";
import {
  createHostRoom,
  getRoomWebSocketUrl,
  leaveHostRoom,
  requestLiveKitToken,
  requestWebSocketTicket,
  type HostSession,
} from "./api";

const webBaseUrl = (
  import.meta.env.VITE_WEB_BASE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

function stopMovieCapture(ref: { current: MediaStream | null }) {
  ref.current?.getTracks().forEach((track) => track.stop());
  ref.current = null;
}

function trackKey(item: SubscribedTrack) {
  return `${item.participant.identity}:${item.publication.trackSid}`;
}

function formatTime(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function RemoteVideo({ item }: { item: SubscribedTrack }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    item.track.attach(element);
    return () => {
      item.track.detach(element);
    };
  }, [item]);

  return (
    <figure className="video-tile">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        aria-label={`${item.participant.name} camera`}
      />
      <figcaption>{item.participant.name || "Guest"}</figcaption>
    </figure>
  );
}

function RemoteAudio({ item }: { item: SubscribedTrack }) {
  const [element, setElement] = useState<HTMLMediaElement | null>(null);

  useEffect(() => {
    if (!element) return;
    item.track.attach(element);
    return () => {
      item.track.detach(element);
    };
  }, [element, item]);

  return <audio ref={setElement} autoPlay />;
}

export function HostApp() {
  const [roomName, setRoomName] = useState("Movie night");
  const [hostSession, setHostSession] = useState<HostSession | null>(null);
  const [mediaState, setMediaState] =
    useState<MediaConnectionState>("disconnected");
  const [mediaError, setMediaError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedFile, setSelectedFile] = useState<SelectedVideoFile | null>(
    null,
  );
  const [videoMetadata, setVideoMetadata] = useState("");
  const [busy, setBusy] = useState(false);
  const [publishedTracks, setPublishedTracks] = useState<string[]>([]);
  const [remoteTracks, setRemoteTracks] = useState<SubscribedTrack[]>([]);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [microphoneBusy, setMicrophoneBusy] = useState(false);
  const [canPlayAudio, setCanPlayAudio] = useState(true);
  const [moviePlaying, setMoviePlaying] = useState(false);
  const [currentPositionMs, setCurrentPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [moviePlaybackRate, setMoviePlaybackRate] = useState(1);
  const [playbackState, setPlaybackState] = useState<PlaybackState | null>(
    null,
  );
  const sessionRef = useRef<LiveKitMediaSession | null>(null);
  const roomSocketRef = useRef<WebSocket | null>(null);
  const roomRef = useRef<HostSession | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureStreamRef = useRef<MediaStream | null>(null);
  const reconnectRef = useRef(false);
  const playbackVersionRef = useRef(-1);
  const controlReconnectAttemptRef = useRef(0);
  const pendingPlaybackUpdateRef = useRef<Pick<
    PlaybackState,
    "status" | "positionMs" | "playbackRate"
  > | null>(null);
  const socketTimerRef = useRef<number | undefined>(undefined);
  const remoteCameraTracks = remoteTracks.filter(
    (item) =>
      item.track.kind === Track.Kind.Video &&
      item.publication.source === Track.Source.Camera,
  );

  const addRemoteTrack = useCallback((item: SubscribedTrack) => {
    setRemoteTracks((current) => {
      const index = current.findIndex(
        (existing) => trackKey(existing) === trackKey(item),
      );
      if (index < 0) return [...current, item];
      return current.map((existing, position) =>
        position === index ? item : existing,
      );
    });
  }, []);

  const removeRemoteTrack = useCallback((item: SubscribedTrack) => {
    setRemoteTracks((current) =>
      current.filter((existing) => existing.track !== item.track),
    );
  }, []);

  const sendPlaybackUpdate = useCallback(
    (state: Pick<PlaybackState, "status" | "positionMs" | "playbackRate">) => {
      const socket = roomSocketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        pendingPlaybackUpdateRef.current = state;
        setNotice("Room controls are reconnecting; try again when connected.");
        return;
      }
      socket.send(
        JSON.stringify({
          type: "playback.update",
          status: state.status,
          positionMs: Math.max(0, Math.round(state.positionMs)),
          playbackRate: state.playbackRate,
        }),
      );
    },
    [],
  );

  const applyPlayback = useCallback(
    (state: PlaybackState) => {
      if (state.version <= playbackVersionRef.current) return;
      playbackVersionRef.current = state.version;
      setPlaybackState(state);
      setMoviePlaybackRate(state.playbackRate);
      const video = videoRef.current;
      if (!video || !selectedFile) return;
      const target = state.positionMs / 1000;
      if (
        Number.isFinite(target) &&
        Math.abs(video.currentTime - target) > 0.75
      ) {
        video.currentTime = target;
      }
      video.playbackRate = state.playbackRate;
      if (state.status === "playing") {
        void video.play().catch(() => {
          setNotice("Select Play to allow movie playback in this window.");
        });
      } else {
        video.pause();
      }
    },
    [selectedFile],
  );

  const startControlSocket = useCallback(
    async (session: HostSession, reconnect = false) => {
      if (!roomRef.current || reconnectRef.current) return;
      reconnectRef.current = reconnect;
      const scheduleReconnect = () => {
        if (!roomRef.current) return;
        const baseDelay = Math.min(
          1000 * 2 ** controlReconnectAttemptRef.current,
          30_000,
        );
        controlReconnectAttemptRef.current += 1;
        const jitter = Math.floor(
          Math.random() * Math.min(baseDelay / 4, 1_000),
        );
        reconnectRef.current = true;
        socketTimerRef.current = window.setTimeout(() => {
          reconnectRef.current = false;
          void startControlSocket(session, true);
        }, baseDelay + jitter);
      };
      try {
        const ticket = await requestWebSocketTicket(
          session.room.code,
          session.sessionCredential,
        );
        if (!roomRef.current) return;
        const socket = new WebSocket(getRoomWebSocketUrl(session.room.code), [
          "streamkwik.v1",
          `ticket.${ticket}`,
        ]);
        roomSocketRef.current = socket;
        socket.onmessage = (message) => {
          try {
            const parsed = roomEventSchema.safeParse(JSON.parse(message.data));
            if (!parsed.success) {
              setNotice("A room control update could not be validated.");
              return;
            }
            const event = parsed.data;
            if (event.type === "room.state") {
              setHostSession((current) =>
                current
                  ? {
                      ...current,
                      room: {
                        ...event.room,
                        playbackState:
                          event.room.playbackState.version >=
                          current.room.playbackState.version
                            ? event.room.playbackState
                            : current.room.playbackState,
                      },
                    }
                  : current,
              );
              applyPlayback(event.room.playbackState);
            } else if (event.type === "playback.updated") {
              applyPlayback(event.playbackState);
            } else if (
              event.type === "participant.joined" ||
              event.type === "participant.updated"
            ) {
              setHostSession((current) =>
                current
                  ? {
                      ...current,
                      room: {
                        ...current.room,
                        participants: [
                          ...current.room.participants.filter(
                            (item) => item.id !== event.participant.id,
                          ),
                          event.participant,
                        ].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt)),
                      },
                    }
                  : current,
              );
            } else if (event.type === "participant.left") {
              setHostSession((current) =>
                current
                  ? {
                      ...current,
                      room: {
                        ...current.room,
                        participants: current.room.participants.filter(
                          (item) => item.id !== event.participantId,
                        ),
                      },
                    }
                  : current,
              );
            } else if (event.type === "room.ended") {
              setNotice("This room has ended.");
            }
          } catch {
            setNotice("A room control update could not be read.");
          }
        };
        socket.onopen = () => {
          reconnectRef.current = false;
          controlReconnectAttemptRef.current = 0;
          const pendingUpdate = pendingPlaybackUpdateRef.current;
          if (pendingUpdate) {
            socket.send(
              JSON.stringify({
                type: "playback.update",
                status: pendingUpdate.status,
                positionMs: Math.max(0, Math.round(pendingUpdate.positionMs)),
                playbackRate: pendingUpdate.playbackRate,
              }),
            );
            pendingPlaybackUpdateRef.current = null;
          }
          setNotice("");
        };
        socket.onerror = () => socket.close();
        socket.onclose = () => {
          roomSocketRef.current = null;
          if (roomRef.current) {
            scheduleReconnect();
          }
        };
      } catch (error) {
        reconnectRef.current = false;
        setNotice(
          error instanceof Error
            ? error.message
            : "Room controls could not connect.",
        );
        scheduleReconnect();
      }
    },
    [applyPlayback],
  );

  async function createRoom() {
    setBusy(true);
    setMediaError("");
    setNotice("");
    try {
      const created = await createHostRoom(roomName.trim());
      roomRef.current = created;
      setHostSession(created);
      setPlaybackState(created.room.playbackState);
      playbackVersionRef.current = created.room.playbackState.version;
      const media = new LiveKitMediaSession({
        onConnectionState: setMediaState,
        onTrackSubscribed: addRemoteTrack,
        onTrackUnsubscribed: removeRemoteTrack,
        onTrackPublished: ({ name }) =>
          setPublishedTracks((current) =>
            current.includes(name) ? current : [...current, name],
          ),
        onTrackUnpublished: (publication) =>
          setPublishedTracks((current) =>
            current.filter((name) => name !== publication.trackName),
          ),
        onAudioPlaybackChanged: setCanPlayAudio,
        onParticipantChanged: (participant, joined) =>
          setNotice(
            joined
              ? `${participant.name || "A guest"} connected.`
              : `${participant.name || "A guest"} left.`,
          ),
        onError: (error) => setMediaError(error.message),
      });
      sessionRef.current = media;
      const token = await requestLiveKitToken(
        created.room.code,
        created.sessionCredential,
      );
      await media.connect(token.url, token.token);
      setCanPlayAudio(media.canPlaybackAudio);
      void startControlSocket(created);
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "The room could not be started.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function selectVideo() {
    setMediaError("");
    try {
      const selected = await window.streamKwikDesktop.selectVideoFile();
      if (!selected) return;
      await sessionRef.current?.unpublishMovie();
      videoRef.current?.pause();
      stopMovieCapture(captureStreamRef);
      if (selectedFile) {
        await window.streamKwikDesktop.releaseVideoFile(selectedFile.id);
      }
      setPublishedTracks((current) =>
        current.filter(
          (name) => name !== "movie-video" && name !== "movie-audio",
        ),
      );
      setSelectedFile(selected);
      setVideoMetadata("");
      setCurrentPositionMs(0);
      setDurationMs(0);
      setMoviePlaying(false);
      setMoviePlaybackRate(1);
      sendPlaybackUpdate({
        status: "paused",
        positionMs: 0,
        playbackRate: 1,
      });
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "The video file could not be selected.",
      );
    }
  }

  async function playAndPublishMovie() {
    const video = videoRef.current;
    const media = sessionRef.current;
    if (!hostSession || !video || !media || !selectedFile) return;
    const alreadyPublished =
      publishedTracks.includes("movie-video") &&
      publishedTracks.includes("movie-audio");
    setBusy(true);
    setMediaError("");
    try {
      await video.play();
      if (alreadyPublished) {
        sendPlaybackUpdate({
          status: "playing",
          positionMs: video.currentTime * 1000,
          playbackRate: video.playbackRate,
        });
        return;
      }

      const captured = captureMovieTracks(video);
      captureStreamRef.current = captured.stream;
      await media.publishMovie(
        captured.videoTrack,
        captured.audioTrack,
        hostSession.participant.permissions,
      );
      sendPlaybackUpdate({
        status: "playing",
        positionMs: video.currentTime * 1000,
        playbackRate: video.playbackRate,
      });
    } catch (error) {
      if (!alreadyPublished) {
        stopMovieCapture(captureStreamRef);
        video.pause();
      }
      setMediaError(
        error instanceof Error
          ? error.message
          : "Movie video and audio could not be published.",
      );
    } finally {
      setBusy(false);
    }
  }

  function pauseMovie() {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    sendPlaybackUpdate({
      status: "paused",
      positionMs: video.currentTime * 1000,
      playbackRate: video.playbackRate,
    });
  }

  function seekMovie(positionMs: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(positionMs)) return;
    const duration = Number.isFinite(video.duration)
      ? video.duration * 1000
      : positionMs;
    video.currentTime = Math.max(0, Math.min(duration, positionMs)) / 1000;
    setCurrentPositionMs(video.currentTime * 1000);
    sendPlaybackUpdate({
      status: video.paused ? "paused" : "playing",
      positionMs: video.currentTime * 1000,
      playbackRate: video.playbackRate,
    });
  }

  function previewMovieSeek(positionMs: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(positionMs)) return;
    video.currentTime = Math.max(0, Math.min(durationMs, positionMs)) / 1000;
    setCurrentPositionMs(video.currentTime * 1000);
  }

  function changePlaybackRate(playbackRate: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(playbackRate)) return;
    video.playbackRate = playbackRate;
    setMoviePlaybackRate(playbackRate);
    sendPlaybackUpdate({
      status: video.paused ? "paused" : "playing",
      positionMs: video.currentTime * 1000,
      playbackRate,
    });
  }

  async function toggleCamera() {
    if (!hostSession || !sessionRef.current) return;
    if (cameraBusy) return;
    setCameraBusy(true);
    setMediaError("");
    try {
      const enabled = !cameraEnabled;
      await sessionRef.current.setCameraEnabled(
        enabled,
        hostSession.participant.permissions,
      );
      setCameraEnabled(enabled);
    } catch (error) {
      setMediaError(
        error instanceof Error ? error.message : "Camera unavailable.",
      );
    } finally {
      setCameraBusy(false);
    }
  }

  async function toggleMicrophone() {
    if (!hostSession || !sessionRef.current) return;
    if (microphoneBusy) return;
    setMicrophoneBusy(true);
    setMediaError("");
    try {
      const enabled = !microphoneEnabled;
      await sessionRef.current.setMicrophoneEnabled(
        enabled,
        hostSession.participant.permissions,
      );
      setMicrophoneEnabled(enabled);
    } catch (error) {
      setMediaError(
        error instanceof Error ? error.message : "Microphone unavailable.",
      );
    } finally {
      setMicrophoneBusy(false);
    }
  }

  async function enableGuestAudio() {
    try {
      await sessionRef.current?.startAudio();
      setCanPlayAudio(true);
    } catch {
      setCanPlayAudio(false);
      setMediaError("Guest audio playback is blocked in this window.");
    }
  }

  async function copyInvitation() {
    if (!hostSession) return;
    const url = new URL("/rooms/join", webBaseUrl);
    url.searchParams.set("roomCode", hostSession.room.code);
    try {
      await navigator.clipboard.writeText(url.toString());
      setNotice("Invitation link copied.");
    } catch {
      setNotice(`Share room code ${hostSession.room.code} with your guest.`);
    }
  }

  async function leaveRoom() {
    if (!hostSession) return;
    setBusy(true);
    roomRef.current = null;
    pendingPlaybackUpdateRef.current = null;
    if (socketTimerRef.current !== undefined) {
      window.clearTimeout(socketTimerRef.current);
    }
    roomSocketRef.current?.close();
    roomSocketRef.current = null;
    try {
      await leaveHostRoom(hostSession.room.code, hostSession.sessionCredential);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? `Room leave request failed: ${error.message}`
          : "Room leave request failed.",
      );
    } finally {
      await sessionRef.current?.disconnect();
      sessionRef.current = null;
      stopMovieCapture(captureStreamRef);
      captureStreamRef.current = null;
      if (selectedFile) {
        await window.streamKwikDesktop.releaseVideoFile(selectedFile.id);
      }
      videoRef.current?.pause();
      if (videoRef.current) videoRef.current.src = "";
      setHostSession(null);
      setSelectedFile(null);
      setRemoteTracks([]);
      setPublishedTracks([]);
      setCameraEnabled(false);
      setMicrophoneEnabled(false);
      setMediaState("disconnected");
      setPlaybackState(null);
      setBusy(false);
    }
  }

  useEffect(
    () => () => {
      roomRef.current = null;
      roomSocketRef.current?.close();
      void sessionRef.current?.disconnect();
      captureStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const durationLabel = moviePlaying ? "Playing" : "Paused";

  return (
    <main className="host-app">
      <header className="host-header">
        <div className="brand-lockup">
          <img src="/stream-kwik-logo.png" alt="logo" />
          <div>
            <h1>Stream Kwik</h1>
            <p>Windows host · media lab</p>
          </div>
        </div>
        {hostSession && (
          <div className="room-actions">
            <div className="room-code">
              <span>ROOM CODE</span>
              <strong>{hostSession.room.code}</strong>
            </div>
            <button
              className="button secondary"
              onClick={() => void copyInvitation()}
            >
              <Copy size={17} /> Copy invite
            </button>
            <button
              className="button ghost"
              onClick={() => void leaveRoom()}
              disabled={busy}
            >
              <X size={17} /> Leave
            </button>
          </div>
        )}
      </header>

      <div className="host-layout">
        <section className="host-main">
          {!hostSession ? (
            <section className="setup-card">
              <div className="hero-icon">
                <Clapperboard size={28} />
              </div>
              <h2>Start a private watch party</h2>
              <p>
                Create a temporary room. Your invite code lets up to five guests
                join.
              </p>
              <label htmlFor="room-name">Room name</label>
              <input
                id="room-name"
                value={roomName}
                maxLength={48}
                onChange={(event) => setRoomName(event.currentTarget.value)}
              />
              <button
                className="button primary wide"
                disabled={busy || !roomName.trim()}
                onClick={() => void createRoom()}
              >
                {busy ? "Connecting room and media…" : "Create room"}
              </button>
              <p className="hint">
                Camera and microphone remain off until you explicitly enable
                them.
              </p>
            </section>
          ) : (
            <>
              <div className="player-card">
                <video
                  ref={videoRef}
                  src={selectedFile?.url}
                  crossOrigin="anonymous"
                  playsInline
                  onPlay={() => setMoviePlaying(true)}
                  onPause={() => setMoviePlaying(false)}
                  onTimeUpdate={(event) =>
                    setCurrentPositionMs(event.currentTarget.currentTime * 1000)
                  }
                  onLoadedMetadata={(event) => {
                    const video = event.currentTarget;
                    setDurationMs(
                      Number.isFinite(video.duration)
                        ? video.duration * 1000
                        : 0,
                    );
                    setMoviePlaybackRate(video.playbackRate);
                    setVideoMetadata(
                      `${video.videoWidth} × ${video.videoHeight} · ${Math.floor(video.duration)} sec`,
                    );
                  }}
                  onEnded={(event) => {
                    const video = event.currentTarget;
                    sendPlaybackUpdate({
                      status: "paused",
                      positionMs: video.currentTime * 1000,
                      playbackRate: video.playbackRate,
                    });
                  }}
                  onError={() =>
                    setMediaError(
                      "This file could not be decoded by Chromium. Try an MP4 with H.264 video and AAC audio.",
                    )
                  }
                />
                {!selectedFile && (
                  <div className="player-empty">
                    <Video size={40} />
                    <p>Select a video file to begin</p>
                  </div>
                )}
                <div className="player-status">
                  {selectedFile ? durationLabel : "No movie selected"} · Media{" "}
                  {mediaState}
                </div>
              </div>

              <div className="movie-card">
                <div className="movie-file">
                  <Clapperboard size={20} />
                  <div>
                    <strong>
                      {selectedFile?.name ?? "Choose a local movie"}
                    </strong>
                    <span>
                      {selectedFile
                        ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB${videoMetadata ? ` · ${videoMetadata}` : ""}`
                        : "Local files stay on this computer; only captured audio/video tracks are sent."}
                    </span>
                  </div>
                </div>
                <div className="control-row">
                  <button
                    className="button secondary"
                    onClick={() => void selectVideo()}
                    disabled={busy}
                  >
                    Browse files
                  </button>
                  <button
                    className="button primary"
                    onClick={() => void playAndPublishMovie()}
                    disabled={
                      !selectedFile || mediaState !== "connected" || busy
                    }
                  >
                    {moviePlaying ? <Pause size={17} /> : <Play size={17} />}
                    {publishedTracks.includes("movie-video")
                      ? "Resume movie"
                      : "Play & publish"}
                  </button>
                  <button
                    className="button secondary"
                    onClick={pauseMovie}
                    disabled={!publishedTracks.includes("movie-video")}
                  >
                    <Pause size={17} /> Pause
                  </button>
                </div>
                <div className="playback-controls">
                  <div className="playback-timeline">
                    <span>{formatTime(currentPositionMs)}</span>
                    <input
                      type="range"
                      min="0"
                      max={Math.max(durationMs, 0)}
                      step="500"
                      value={Math.min(currentPositionMs, durationMs)}
                      aria-label="Seek movie"
                      disabled={!selectedFile || durationMs <= 0}
                      onChange={(event) =>
                        previewMovieSeek(Number(event.currentTarget.value))
                      }
                      onPointerUp={(event) =>
                        seekMovie(Number(event.currentTarget.value))
                      }
                      onKeyUp={(event) =>
                        seekMovie(Number(event.currentTarget.value))
                      }
                    />
                    <span>{formatTime(durationMs)}</span>
                  </div>
                  <div className="control-row playback-options">
                    <button
                      className="button secondary"
                      onClick={() => seekMovie(currentPositionMs - 10_000)}
                      disabled={!selectedFile}
                    >
                      −10 sec
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => seekMovie(currentPositionMs + 10_000)}
                      disabled={!selectedFile}
                    >
                      +10 sec
                    </button>
                    <label className="playback-rate">
                      Playback speed
                      <select
                        value={moviePlaybackRate}
                        disabled={!selectedFile}
                        onChange={(event) =>
                          changePlaybackRate(Number(event.currentTarget.value))
                        }
                      >
                        {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}×
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>

              <div className="control-row device-controls">
                <button
                  className={`button ${cameraEnabled ? "primary" : "secondary"}`}
                  disabled={mediaState !== "connected" || cameraBusy}
                  onClick={() => void toggleCamera()}
                >
                  {cameraEnabled ? (
                    <CameraOff size={17} />
                  ) : (
                    <Camera size={17} />
                  )}
                  {cameraBusy
                    ? "Camera…"
                    : cameraEnabled
                      ? "Turn camera off"
                      : "Enable camera"}
                </button>
                <button
                  className={`button ${microphoneEnabled ? "primary" : "secondary"}`}
                  disabled={mediaState !== "connected" || microphoneBusy}
                  onClick={() => void toggleMicrophone()}
                >
                  {microphoneEnabled ? <MicOff size={17} /> : <Mic size={17} />}
                  {microphoneBusy
                    ? "Microphone…"
                    : microphoneEnabled
                      ? "Mute microphone"
                      : "Enable microphone"}
                </button>
                <span className="track-status">
                  Published:{" "}
                  {publishedTracks.length ? publishedTracks.join(", ") : "none"}
                </span>
              </div>
              <p className="hint">
                Movie sharing requires both a live video and audio track. If the
                file has no audio or Chromium cannot capture it, nothing is
                published.
              </p>
            </>
          )}

          {(mediaError || notice) && (
            <p
              className={mediaError ? "alert error" : "alert"}
              role={mediaError ? "alert" : "status"}
            >
              {mediaError || notice}
            </p>
          )}
        </section>

        <aside className="guest-panel">
          <div className="guest-heading">
            <div>
              <h2>Guests</h2>
              <p>
                {hostSession
                  ? `${hostSession.room.participants.length} / 6 in room`
                  : "Invite friends after creating a room"}
              </p>
            </div>
            <span
              className={`status-dot ${mediaState}`}
              aria-label={`Media ${mediaState}`}
            />
          </div>
          {remoteCameraTracks.length ? (
            <div className="guest-grid">
              {remoteCameraTracks.map((item) => (
                <RemoteVideo key={trackKey(item)} item={item} />
              ))}
            </div>
          ) : (
            <div className="guest-empty">
              <Camera size={28} />
              <p>Guest cameras appear here</p>
              <span>Media connection: {mediaState}</span>
            </div>
          )}
          {remoteTracks
            .filter((item) => item.track.kind === Track.Kind.Audio)
            .map((item) => (
              <RemoteAudio key={trackKey(item)} item={item} />
            ))}
          {!canPlayAudio && (
            <button
              className="button secondary wide"
              onClick={() => void enableGuestAudio()}
            >
              Enable guest audio
            </button>
          )}
          {hostSession?.room.participants
            .filter(
              (participant) => participant.id !== hostSession.participant.id,
            )
            .map((participant) => (
              <div className="guest-presence" key={participant.id}>
                <span
                  className={`presence-dot ${participant.isOnline ? "online" : ""}`}
                />
                <span>{participant.displayName}</span>
                <small>
                  {participant.isOnline ? "In room" : "Reconnecting"}
                </small>
              </div>
            ))}
        </aside>
      </div>
    </main>
  );
}
