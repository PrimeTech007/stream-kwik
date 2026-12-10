"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, CameraOff, Mic, MicOff, Play, Volume2 } from "lucide-react";
import type { Room as RoomContract } from "@stream-kwik/shared";
import {
  LiveKitMediaSession,
  Track,
  type MediaConnectionState,
  type SubscribedTrack,
} from "@stream-kwik/media";
import { Button } from "@/components/ui/button";
import { getLiveKitToken } from "@/lib/api";

type Props = {
  room: RoomContract | null;
  roomId: string;
  onPlaybackUpdate: (
    status: "playing" | "paused",
    positionMs: number,
    playbackRate: number,
  ) => void;
};

type RemoteTrack = SubscribedTrack["track"];

function trackKey(track: SubscribedTrack) {
  return `${track.participant.identity}:${track.publication.trackSid}`;
}

type VideoFrameElement = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function AttachedVideo({
  item,
  onFrameDecoded,
  onMediaError,
}: {
  item: SubscribedTrack;
  onFrameDecoded?: (track: RemoteTrack) => void;
  onMediaError?: (message: string) => void;
}) {
  const elementRef = useRef<HTMLVideoElement>(null);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const video = element as VideoFrameElement;
    let frameCallbackId: number | undefined;
    let active = true;
    setPlaybackBlocked(false);
    const decodedFrame = () => {
      if (!active) return;
      onFrameDecoded?.(item.track);
      if (video.requestVideoFrameCallback) {
        frameCallbackId = video.requestVideoFrameCallback(decodedFrame);
      }
    };
    const handleError = () => {
      const code = element.error?.code;
      onMediaError?.(
        `The received video track could not be decoded${code ? ` (media error ${code})` : ""}.`,
      );
    };
    const handlePlaying = () => setPlaybackBlocked(false);

    element.addEventListener("error", handleError);
    element.addEventListener("playing", handlePlaying);
    if (video.requestVideoFrameCallback) {
      frameCallbackId = video.requestVideoFrameCallback(decodedFrame);
    } else {
      element.addEventListener("loadeddata", decodedFrame, { once: true });
    }
    item.track.attach(element);
    void element.play().catch(() => {
      if (!active) return;
      setPlaybackBlocked(true);
    });
    return () => {
      active = false;
      if (frameCallbackId !== undefined && video.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(frameCallbackId);
      }
      element.removeEventListener("error", handleError);
      element.removeEventListener("playing", handlePlaying);
      element.removeEventListener("loadeddata", decodedFrame);
      item.track.detach(element);
    };
  }, [item, onFrameDecoded, onMediaError]);

  return (
    <div className="relative">
      <video
        ref={elementRef}
        autoPlay
        playsInline
        muted
        className="aspect-video w-full rounded-lg bg-player-surface object-contain"
        aria-label={`${item.participant.name} video`}
      />
      {playbackBlocked && (
        <Button
          className="absolute inset-0 m-auto h-fit min-h-11 w-fit"
          size="sm"
          onClick={() => {
            const element = elementRef.current;
            if (!element) return;
            void element.play().then(
              () => setPlaybackBlocked(false),
              () => setPlaybackBlocked(true),
            );
          }}
        >
          Play video
        </Button>
      )}
    </div>
  );
}

function AttachedAudio({
  item,
  retrySignal,
  onPlaybackBlocked,
  onPlaybackStarted,
  onPlaybackStopped,
  onMediaError,
}: {
  item: SubscribedTrack;
  retrySignal: number;
  onPlaybackBlocked: (track: RemoteTrack) => void;
  onPlaybackStarted: (track: RemoteTrack) => void;
  onPlaybackStopped: (track: RemoteTrack) => void;
  onMediaError: (message: string) => void;
}) {
  const elementRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const handleError = () => {
      const code = element.error?.code;
      onMediaError(
        `The received audio track could not be played${code ? ` (media error ${code})` : ""}.`,
      );
    };
    const handlePlaying = () => onPlaybackStarted(item.track);
    const handlePause = () => onPlaybackStopped(item.track);
    element.addEventListener("error", handleError);
    element.addEventListener("playing", handlePlaying);
    element.addEventListener("pause", handlePause);
    item.track.attach(element);
    void element.play().catch(() => onPlaybackBlocked(item.track));
    return () => {
      element.removeEventListener("error", handleError);
      element.removeEventListener("playing", handlePlaying);
      element.removeEventListener("pause", handlePause);
      item.track.detach(element);
      onPlaybackStopped(item.track);
    };
  }, [
    item,
    onMediaError,
    onPlaybackBlocked,
    onPlaybackStarted,
    onPlaybackStopped,
  ]);

  useEffect(() => {
    if (retrySignal === 0) return;
    const element = elementRef.current;
    if (!element) return;
    void element.play().catch(() => onPlaybackBlocked(item.track));
  }, [item, onPlaybackBlocked, retrySignal]);

  return <audio ref={elementRef} autoPlay />;
}

export function LiveKitGuestMedia({ room, roomId, onPlaybackUpdate }: Props) {
  const sessionRef = useRef<LiveKitMediaSession | null>(null);
  const [mediaState, setMediaState] =
    useState<MediaConnectionState>("connecting");
  const [tracks, setTracks] = useState<SubscribedTrack[]>([]);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [microphoneBusy, setMicrophoneBusy] = useState(false);
  const [canPlayAudio, setCanPlayAudio] = useState(true);
  const [audioRetrySignal, setAudioRetrySignal] = useState(0);
  const [playingAudioTracks, setPlayingAudioTracks] = useState<RemoteTrack[]>(
    [],
  );
  const [blockedAudioTracks, setBlockedAudioTracks] = useState<RemoteTrack[]>(
    [],
  );
  const [mediaError, setMediaError] = useState("");
  const [decodedMovieTrack, setDecodedMovieTrack] =
    useState<RemoteTrack | null>(null);
  const [playbackClock, setPlaybackClock] = useState(() => Date.now());

  const reportPlaybackBlocked = useCallback((track: RemoteTrack) => {
    setCanPlayAudio(false);
    setBlockedAudioTracks((current) =>
      current.includes(track) ? current : [...current, track],
    );
  }, []);
  const reportPlaybackStarted = useCallback((track: RemoteTrack) => {
    setCanPlayAudio(true);
    setPlayingAudioTracks((current) =>
      current.includes(track) ? current : [...current, track],
    );
    setBlockedAudioTracks((current) =>
      current.filter((blocked) => blocked !== track),
    );
  }, []);
  const reportPlaybackStopped = useCallback((track: RemoteTrack) => {
    setPlayingAudioTracks((current) =>
      current.filter((playing) => playing !== track),
    );
  }, []);
  const reportMediaError = useCallback((message: string) => {
    setMediaError(message);
  }, []);

  useEffect(() => {
    let active = true;
    const session = new LiveKitMediaSession({
      onConnectionState: (state) => {
        if (active) {
          setMediaState(state);
          if (state === "disconnected") {
            setTracks([]);
            setPlayingAudioTracks([]);
            setBlockedAudioTracks([]);
            setDecodedMovieTrack(null);
            setCameraEnabled(false);
            setMicrophoneEnabled(false);
          }
        }
      },
      onTrackSubscribed: (item) => {
        if (!active) return;
        setTracks((current) => {
          const index = current.findIndex(
            (existing) => trackKey(existing) === trackKey(item),
          );
          if (index < 0) return [...current, item];
          return current.map((existing, position) =>
            position === index ? item : existing,
          );
        });
      },
      onTrackUnsubscribed: (item) => {
        if (active) {
          setTracks((current) =>
            current.filter((existing) => existing.track !== item.track),
          );
          setPlayingAudioTracks((current) =>
            current.filter((track) => track !== item.track),
          );
          setBlockedAudioTracks((current) =>
            current.filter((track) => track !== item.track),
          );
          setDecodedMovieTrack((current) =>
            current === item.track ? null : current,
          );
        }
      },
      onTrackSubscriptionFailed: (trackSid, participant) => {
        if (active) {
          setMediaError(
            `Could not subscribe to track ${trackSid} from ${participant.name || "a participant"}.`,
          );
        }
      },
      onAudioPlaybackChanged: (canPlay) => {
        if (active) setCanPlayAudio(canPlay);
      },
      onError: (error) => {
        if (active) setMediaError(error.message);
      },
      onTrackUnpublished: (publication) => {
        if (!active) return;
        if (publication.source === Track.Source.Camera) setCameraEnabled(false);
        if (publication.source === Track.Source.Microphone) {
          setMicrophoneEnabled(false);
        }
      },
    });
    sessionRef.current = session;
    setMediaState("connecting");
    setMediaError("");

    void getLiveKitToken(roomId)
      .then(async ({ url, token }) => {
        if (!active) return;
        await session.connect(url, token);
        if (active) setCanPlayAudio(session.canPlaybackAudio);
      })
      .catch((error: unknown) => {
        if (active) {
          setMediaState("disconnected");
          setMediaError(
            error instanceof Error
              ? error.message
              : "LiveKit could not be reached.",
          );
        }
      });

    return () => {
      active = false;
      sessionRef.current = null;
      void session.disconnect();
      setTracks([]);
    };
  }, [roomId]);

  const movieTrack = useMemo(
    () =>
      tracks.find(
        (item) =>
          item.publication.trackName === "movie-video" &&
          item.track.kind === Track.Kind.Video,
      ),
    [tracks],
  );
  const cameraTracks = useMemo(
    () =>
      tracks.filter(
        (item) =>
          item.track.kind === Track.Kind.Video &&
          item.publication.source === Track.Source.Camera,
      ),
    [tracks],
  );
  const movieAudioTracks = useMemo(
    () =>
      tracks.filter(
        (item) =>
          item.publication.trackName === "movie-audio" &&
          item.track.kind === Track.Kind.Audio,
      ),
    [tracks],
  );
  const reportDecodedFrame = useCallback((track: RemoteTrack) => {
    setDecodedMovieTrack(track);
  }, []);
  const ownParticipant = room?.participants.find(
    (item) => item.id === sessionRef.current?.localIdentity,
  );

  useEffect(() => {
    if (!room || room.playbackState.status !== "playing") return;
    const timer = window.setInterval(() => setPlaybackClock(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [room?.playbackState.status, room?.playbackState.updatedAt]);

  const toggleCamera = useCallback(async () => {
    if (!ownParticipant || !sessionRef.current) return;
    if (cameraBusy) return;
    setCameraBusy(true);
    setMediaError("");
    try {
      const next = !cameraEnabled;
      await sessionRef.current.setCameraEnabled(
        next,
        ownParticipant.permissions,
      );
      setCameraEnabled(next);
    } catch (error) {
      setMediaError(
        error instanceof Error ? error.message : "Camera could not be enabled.",
      );
    } finally {
      setCameraBusy(false);
    }
  }, [cameraBusy, cameraEnabled, ownParticipant]);

  const toggleMicrophone = useCallback(async () => {
    if (!ownParticipant || !sessionRef.current) return;
    if (microphoneBusy) return;
    setMicrophoneBusy(true);
    setMediaError("");
    try {
      const next = !microphoneEnabled;
      await sessionRef.current.setMicrophoneEnabled(
        next,
        ownParticipant.permissions,
      );
      setMicrophoneEnabled(next);
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "Microphone could not be enabled.",
      );
    } finally {
      setMicrophoneBusy(false);
    }
  }, [microphoneBusy, microphoneEnabled, ownParticipant]);

  async function enableAudioPlayback() {
    try {
      await sessionRef.current?.startAudio();
      setCanPlayAudio(sessionRef.current?.canPlaybackAudio ?? false);
      setAudioRetrySignal((current) => current + 1);
    } catch {
      setCanPlayAudio(false);
      setMediaError("Audio playback is blocked. Allow audio in your browser.");
    }
  }

  const positionMs = room
    ? room.playbackState.positionMs +
      (room.playbackState.status === "playing"
        ? Math.max(
            0,
            playbackClock - Date.parse(room.playbackState.updatedAt),
          ) * room.playbackState.playbackRate
        : 0)
    : 0;
  const canControlPlayback = Boolean(
    ownParticipant?.permissions.playbackControl,
  );

  return (
    <section
      className="flex w-full min-w-0 flex-col gap-4"
      aria-label="Live media"
    >
      <div className="min-w-0 rounded-xl bg-player-surface p-3 text-on-player-surface sm:p-4">
        {movieTrack ? (
          <AttachedVideo
            item={movieTrack}
            onFrameDecoded={reportDecodedFrame}
            onMediaError={reportMediaError}
          />
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg bg-black/70 text-center">
            <Volume2 className="size-8 opacity-70" aria-hidden="true" />
            <p className="font-medium">Waiting for the host&apos;s movie</p>
            <p className="text-sm opacity-70">
              {mediaState === "connected"
                ? "LiveKit connected; no movie video track is published yet."
                : `Live media ${mediaState}.`}
            </p>
          </div>
        )}
        {tracks
          .filter((item) => item.track.kind === Track.Kind.Audio)
          .map((item) => (
            <AttachedAudio
              key={trackKey(item)}
              item={item}
              retrySignal={audioRetrySignal}
              onPlaybackBlocked={reportPlaybackBlocked}
              onPlaybackStarted={reportPlaybackStarted}
              onPlaybackStopped={reportPlaybackStopped}
              onMediaError={reportMediaError}
            />
          ))}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">
            Media: <span className="font-semibold">{mediaState}</span>
            {movieTrack
              ? decodedMovieTrack === movieTrack.track
                ? " · Movie frame decoded"
                : " · Movie video subscribed; waiting for a decoded frame"
              : ""}
            {movieAudioTracks.length
              ? playingAudioTracks.includes(movieAudioTracks[0].track)
                ? " · Movie audio playing"
                : " · Movie audio subscribed; waiting for playback"
              : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {(!canPlayAudio || blockedAudioTracks.length > 0) && (
              <Button
                size="lg"
                variant="secondary"
                className="min-h-11"
                onClick={() => void enableAudioPlayback()}
              >
                <Volume2 data-icon="inline-start" />
                Tap to enable audio
              </Button>
            )}
            <Button
              size="lg"
              variant="outline"
              className="min-h-11"
              disabled={
                !ownParticipant?.permissions.camera ||
                mediaState !== "connected" ||
                cameraBusy
              }
              onClick={() => void toggleCamera()}
            >
              {cameraEnabled ? (
                <CameraOff data-icon="inline-start" />
              ) : (
                <Camera data-icon="inline-start" />
              )}
              {cameraBusy
                ? "Camera…"
                : cameraEnabled
                  ? "Camera off"
                  : "Camera on"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11"
              disabled={
                !ownParticipant?.permissions.microphone ||
                mediaState !== "connected" ||
                microphoneBusy
              }
              onClick={() => void toggleMicrophone()}
            >
              {microphoneEnabled ? (
                <MicOff data-icon="inline-start" />
              ) : (
                <Mic data-icon="inline-start" />
              )}
              {microphoneBusy
                ? "Microphone…"
                : microphoneEnabled
                  ? "Mute"
                  : "Unmute"}
            </Button>
          </div>
        </div>
        {room && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              size="lg"
              variant="secondary"
              className="min-h-11"
              disabled={!canControlPlayback || mediaState !== "connected"}
              onClick={() =>
                onPlaybackUpdate(
                  room.playbackState.status === "playing"
                    ? "paused"
                    : "playing",
                  positionMs,
                  room.playbackState.playbackRate,
                )
              }
            >
              <Play data-icon="inline-start" />
              {room.playbackState.status === "playing"
                ? "Pause host"
                : "Play host"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11"
              disabled={
                !ownParticipant?.permissions.seek || mediaState !== "connected"
              }
              onClick={() =>
                onPlaybackUpdate(
                  room.playbackState.status === "playing"
                    ? "playing"
                    : "paused",
                  Math.max(0, positionMs - 10_000),
                  room.playbackState.playbackRate,
                )
              }
            >
              −10s
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11"
              disabled={
                !ownParticipant?.permissions.seek || mediaState !== "connected"
              }
              onClick={() =>
                onPlaybackUpdate(
                  room.playbackState.status === "playing"
                    ? "playing"
                    : "paused",
                  positionMs + 10_000,
                  room.playbackState.playbackRate,
                )
              }
            >
              +10s
            </Button>
            <label className="flex items-center gap-2 text-sm">
              Rate
              <select
                className="min-h-11 rounded border border-border bg-background px-2 py-1 text-foreground"
                value={room.playbackState.playbackRate}
                disabled={
                  !ownParticipant?.permissions.playbackRate ||
                  mediaState !== "connected"
                }
                onChange={(event) =>
                  onPlaybackUpdate(
                    room.playbackState.status === "playing"
                      ? "playing"
                      : "paused",
                    positionMs,
                    Number(event.currentTarget.value),
                  )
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
        )}
      </div>

      {mediaError && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
        >
          {mediaError}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {cameraTracks.map((item) => (
          <figure
            key={trackKey(item)}
            className="rounded-lg border border-border bg-surface p-2"
          >
            <AttachedVideo item={item} onMediaError={reportMediaError} />
            <figcaption className="px-1 pt-2 text-sm font-medium">
              {item.participant.name || "Participant"}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
