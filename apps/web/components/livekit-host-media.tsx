"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import type { Room, RoomParticipant } from "@stream-kwik/shared";
import {
  captureMovieTracks,
  LiveKitMediaSession,
  Track,
  type MediaConnectionState,
  type SubscribedTrack,
} from "@stream-kwik/media";
import { Button } from "@/components/ui/button";
import { getLiveKitToken } from "@/lib/api";
import { MoviePlayer } from "@/components/movie-player";
import { seekMovieBy } from "@/lib/playback-controls";

type Props = {
  room: Room;
  roomId: string;
  participant: RoomParticipant;
  controlsConnected: boolean;
  onPlaybackUpdate: (
    status: "playing" | "paused",
    positionMs: number,
    playbackRate: number,
  ) => void;
};

function trackKey(item: SubscribedTrack) {
  return `${item.participant.identity}:${item.publication.trackSid}`;
}

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

function waitForVideoFrame(video: HTMLVideoElement) {
  const frameVideo = video as HTMLVideoElement & {
    requestVideoFrameCallback?: (callback: () => void) => number;
    cancelVideoFrameCallback?: (handle: number) => void;
  };
  return new Promise<void>((resolve, reject) => {
    let callbackId: number | undefined;
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(
        new Error("No decoded video frame arrived from the selected file."),
      );
    }, 5000);
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener("loadeddata", onLoadedData);
      if (callbackId !== undefined) {
        frameVideo.cancelVideoFrameCallback?.(callbackId);
      }
    };
    const complete = () => {
      cleanup();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        resolve();
      } else {
        reject(new Error("The browser did not decode a usable video frame."));
      }
    };
    const onLoadedData = () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) complete();
    };

    if (frameVideo.requestVideoFrameCallback) {
      callbackId = frameVideo.requestVideoFrameCallback(complete);
    } else if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      complete();
    } else {
      video.addEventListener("loadeddata", onLoadedData);
    }
  });
}

function RemoteVideo({ item }: { item: SubscribedTrack }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    item.track.attach(video);
    return () => {
      item.track.detach(video);
    };
  }, [item]);

  return (
    <figure className="rounded-lg border border-border bg-background p-2">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="aspect-video w-full rounded-md bg-player-surface object-contain"
        aria-label={`${item.participant.name || "Guest"} camera`}
      />
      <figcaption className="px-1 pt-2 text-sm font-medium">
        {item.participant.name || "Guest"}
      </figcaption>
    </figure>
  );
}

function RemoteAudio({
  item,
  retrySignal,
  onPlaybackBlocked,
}: {
  item: SubscribedTrack;
  retrySignal: number;
  onPlaybackBlocked: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    item.track.attach(audio);
    void audio.play().catch(() => onPlaybackBlocked());
    return () => {
      item.track.detach(audio);
    };
  }, [item, onPlaybackBlocked, retrySignal]);

  return <audio ref={audioRef} autoPlay />;
}

export function LiveKitHostMedia({
  room,
  roomId,
  participant,
  controlsConnected,
  onPlaybackUpdate,
}: Props) {
  const sessionRef = useRef<LiveKitMediaSession | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureStreamRef = useRef<MediaStream | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const startingRef = useRef(false);
  const publishedRef = useRef(false);
  const lastAppliedVersionRef = useRef(-1);
  const [mediaState, setMediaState] =
    useState<MediaConnectionState>("connecting");
  const [remoteTracks, setRemoteTracks] = useState<SubscribedTrack[]>([]);
  const [publishedTracks, setPublishedTracks] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [fileReady, setFileReady] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [positionMs, setPositionMs] = useState(0);
  const [volume, setVolume] = useState(1);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);
  const [moviePlaying, setMoviePlaying] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [remoteAudioBlocked, setRemoteAudioBlocked] = useState(false);
  const [audioRetrySignal, setAudioRetrySignal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [pageHidden, setPageHidden] = useState(false);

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
  const reportRemoteAudioBlocked = useCallback(() => {
    setRemoteAudioBlocked(true);
  }, []);

  useEffect(() => {
    let active = true;
    const session = new LiveKitMediaSession({
      onConnectionState: (state) => {
        if (!active) return;
        setMediaState(state);
        if (state === "disconnected") {
          setRemoteTracks([]);
          setCameraEnabled(false);
          setMicrophoneEnabled(false);
          setPublishedTracks([]);
          publishedRef.current = false;
        }
      },
      onTrackSubscribed: (item) => {
        if (active) addRemoteTrack(item);
      },
      onTrackUnsubscribed: (item) => {
        if (active) removeRemoteTrack(item);
      },
      onTrackSubscriptionFailed: (trackSid, remoteParticipant) => {
        if (active) {
          setMediaError(
            `Could not subscribe to track ${trackSid} from ${remoteParticipant.name || "a participant"}.`,
          );
        }
      },
      onTrackPublished: ({ name }) => {
        if (!active) return;
        setPublishedTracks((current) =>
          current.includes(name) ? current : [...current, name],
        );
      },
      onTrackUnpublished: (publication) => {
        if (!active) return;
        setPublishedTracks((current) =>
          current.filter((name) => name !== publication.trackName),
        );
        if (
          publication.trackName === "movie-video" ||
          publication.trackName === "movie-audio"
        ) {
          publishedRef.current = false;
        }
      },
      onParticipantChanged: (remoteParticipant, joined) => {
        if (active) {
          setNotice(
            joined
              ? `${remoteParticipant.name || "A guest"} connected.`
              : `${remoteParticipant.name || "A guest"} left.`,
          );
        }
      },
      onError: (error) => {
        if (active) setMediaError(error.message);
      },
    });
    sessionRef.current = session;
    setMediaError("");

    void getLiveKitToken(roomId)
      .then(async ({ url, token }) => {
        if (!active) return;
        await session.connect(url, token);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMediaState("disconnected");
        setMediaError(
          error instanceof Error
            ? error.message
            : "LiveKit could not be reached.",
        );
      });

    return () => {
      active = false;
      sessionRef.current = null;
      const stream = captureStreamRef.current;
      captureStreamRef.current = null;
      const currentObjectUrl = objectUrlRef.current;
      objectUrlRef.current = null;
      const cleanup = async () => {
        try {
          await session.unpublishMovie();
        } catch (error) {
          console.error(
            "Could not unpublish movie tracks on room exit.",
            error,
          );
        }
        try {
          await session.disconnect();
        } catch (error) {
          console.error("Could not disconnect LiveKit on room exit.", error);
        } finally {
          stopTracks(stream);
          if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
        }
      };
      void cleanup();
    };
  }, [addRemoteTrack, removeRemoteTrack, roomId]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && publishedRef.current) {
        setPageHidden(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  useEffect(() => {
    const playback = room.playbackState;
    if (playback.version <= lastAppliedVersionRef.current) return;
    lastAppliedVersionRef.current = playback.version;
    const video = videoRef.current;
    if (!video || !publishedRef.current) return;

    const targetSeconds = playback.positionMs / 1000;
    if (
      Number.isFinite(targetSeconds) &&
      Math.abs(video.currentTime - targetSeconds) > 0.75
    ) {
      video.currentTime = targetSeconds;
    }
    video.playbackRate = playback.playbackRate;
    if (playback.status === "playing") {
      void video.play().catch(() => {
        setNotice("Tap Play to resume movie playback in this browser.");
      });
    } else {
      video.pause();
    }
  }, [room.playbackState]);

  async function selectFile(file: File | undefined) {
    if (!file) return;
    setMediaError("");
    setNotice("");
    if (busy) return;

    try {
      if (publishedRef.current) {
        await sessionRef.current?.unpublishMovie();
        publishedRef.current = false;
      }
      stopTracks(captureStreamRef.current);
      captureStreamRef.current = null;
      videoRef.current?.pause();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);

      const nextObjectUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextObjectUrl;
      setSelectedFile(file);
      setObjectUrl(nextObjectUrl);
      setFileReady(false);
      setDurationMs(0);
      setPositionMs(0);
      setPublishedTracks((current) =>
        current.filter(
          (name) => name !== "movie-video" && name !== "movie-audio",
        ),
      );
      setNotice("File selected locally. Press Start streaming when ready.");
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "The previous movie tracks could not be stopped.",
      );
    }
  }

  async function startStreaming() {
    if (startingRef.current || publishedRef.current) return;
    const video = videoRef.current;
    const session = sessionRef.current;
    if (!video || !fileReady || !session) return;
    if (!participant.permissions.movieShare) {
      setMediaError(
        "This host session is not permitted to publish movie media.",
      );
      return;
    }
    if (!controlsConnected) {
      setMediaError(
        "Room playback controls are reconnecting. Wait before starting.",
      );
      return;
    }
    if (mediaState !== "connected") {
      setMediaError("Wait for the LiveKit room to connect before streaming.");
      return;
    }

    startingRef.current = true;
    setBusy(true);
    setStartBusy(true);
    setMediaError("");
    setNotice("");
    try {
      await video.play();
      await waitForVideoFrame(video);
      const captured = captureMovieTracks(video);
      captureStreamRef.current = captured.stream;
      await session.publishMovie(
        captured.videoTrack,
        captured.audioTrack,
        participant.permissions,
      );
      publishedRef.current = true;
      setPositionMs(video.currentTime * 1000);
      onPlaybackUpdate("playing", video.currentTime * 1000, video.playbackRate);
      setNotice(
        "Movie tracks are published to LiveKit. Guest video and audible audio must still be confirmed on another device.",
      );
    } catch (error) {
      video.pause();
      stopTracks(captureStreamRef.current);
      captureStreamRef.current = null;
      setMediaError(
        error instanceof Error
          ? error.message
          : "The movie could not be captured and published.",
      );
    } finally {
      startingRef.current = false;
      setStartBusy(false);
      setBusy(false);
    }
  }

  async function stopStreaming() {
    if (busy) return;
    setBusy(true);
    setMediaError("");
    try {
      videoRef.current?.pause();
      const video = videoRef.current;
      onPlaybackUpdate(
        "paused",
        (video?.currentTime ?? 0) * 1000,
        video?.playbackRate ?? 1,
      );
      await sessionRef.current?.unpublishMovie();
      captureStreamRef.current = null;
      publishedRef.current = false;
      setPublishedTracks((current) =>
        current.filter(
          (name) => name !== "movie-video" && name !== "movie-audio",
        ),
      );
      setNotice("Movie tracks stopped. The local preview is still available.");
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "Movie tracks could not be unpublished cleanly.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video || !publishedRef.current || !controlsConnected) return;
    setMediaError("");
    try {
      if (video.paused) {
        await video.play();
        onPlaybackUpdate(
          "playing",
          video.currentTime * 1000,
          video.playbackRate,
        );
      } else {
        video.pause();
        onPlaybackUpdate(
          "paused",
          video.currentTime * 1000,
          video.playbackRate,
        );
      }
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "Movie playback could not be changed.",
      );
    }
  }

  function seekMovie(position: number) {
    const video = videoRef.current;
    if (!video || !publishedRef.current || !Number.isFinite(position)) return;
    video.currentTime = Math.max(0, Math.min(durationMs, position)) / 1000;
    setPositionMs(video.currentTime * 1000);
  }

  function commitSeek(position?: number) {
    const video = videoRef.current;
    if (
      !video ||
      !publishedRef.current ||
      !controlsConnected ||
      !participant.permissions.playbackControl ||
      !participant.permissions.seek
    ) {
      return;
    }
    if (position !== undefined && Number.isFinite(position)) {
      video.currentTime = Math.max(0, Math.min(durationMs, position)) / 1000;
      setPositionMs(video.currentTime * 1000);
    }
    onPlaybackUpdate(
      video.paused ? "paused" : "playing",
      video.currentTime * 1000,
      video.playbackRate,
    );
  }

  function skipMovie(seconds: -10 | 10) {
    const video = videoRef.current;
    if (
      !video ||
      !publishedRef.current ||
      !controlsConnected ||
      busy ||
      !participant.permissions.playbackControl ||
      !participant.permissions.seek
    ) {
      return;
    }
    const nextPositionMs = seekMovieBy(video, seconds, onPlaybackUpdate);
    if (nextPositionMs !== null) setPositionMs(nextPositionMs);
  }

  function setPlaybackRate(playbackRate: number) {
    const video = videoRef.current;
    if (
      !video ||
      !publishedRef.current ||
      !controlsConnected ||
      !participant.permissions.playbackRate ||
      ![0.5, 0.75, 1, 1.25, 1.5, 2].includes(playbackRate)
    ) {
      return;
    }
    video.playbackRate = playbackRate;
    onPlaybackUpdate(
      video.paused ? "paused" : "playing",
      video.currentTime * 1000,
      video.playbackRate,
    );
  }

  function setMovieVolume(nextVolume: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextVolume)) return;
    const boundedVolume = Math.max(0, Math.min(1, nextVolume));
    try {
      video.volume = boundedVolume;
      setVolume(video.volume);
      if (Math.abs(video.volume - boundedVolume) > 0.01) {
        setMediaError("This browser does not allow movie volume control.");
      } else {
        setMediaError("");
      }
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "This browser does not allow movie volume control.",
      );
    }
  }

  async function enableGuestAudio() {
    try {
      await sessionRef.current?.startAudio();
      setRemoteAudioBlocked(false);
      setAudioRetrySignal((current) => current + 1);
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "Guest audio playback is blocked by this browser.",
      );
    }
  }

  async function toggleCamera() {
    const session = sessionRef.current;
    if (!session || busy) return;
    setBusy(true);
    setMediaError("");
    try {
      const next = !cameraEnabled;
      await session.setCameraEnabled(next, participant.permissions);
      setCameraEnabled(next);
    } catch (error) {
      setMediaError(
        error instanceof Error ? error.message : "Camera could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleMicrophone() {
    const session = sessionRef.current;
    if (!session || busy) return;
    setBusy(true);
    setMediaError("");
    try {
      const next = !microphoneEnabled;
      await session.setMicrophoneEnabled(next, participant.permissions);
      setMicrophoneEnabled(next);
    } catch (error) {
      setMediaError(
        error instanceof Error
          ? error.message
          : "Microphone could not be changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  const movieTracksPublished =
    publishedTracks.includes("movie-video") &&
    publishedTracks.includes("movie-audio");
  const remoteCameraTracks = remoteTracks.filter(
    (item) =>
      item.track.kind === Track.Kind.Video &&
      item.publication.source === Track.Source.Camera,
  );
  const remoteAudioTracks = remoteTracks.filter(
    (item) => item.track.kind === Track.Kind.Audio,
  );

  return (
    <section
      className="flex w-full min-w-0 flex-col gap-4"
      aria-label="Host media controls"
    >
      <div className="flex min-w-0 flex-col gap-4 overflow-hidden rounded-xl border border-on-player-surface/15 bg-player-surface p-3 text-on-player-surface sm:p-4">
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-heading text-xl font-semibold">Host media</h3>
            <p className="text-sm opacity-80">LiveKit: {mediaState}</p>
          </div>
          <p className="max-w-full break-words rounded-full border border-on-player-surface/20 px-3 py-1 text-xs sm:text-sm">
            Movie tracks:{" "}
            {movieTracksPublished
              ? "movie-video + movie-audio"
              : "not publishing"}
          </p>
        </header>

        <section
          className="grid min-w-0 gap-3 rounded-lg border border-on-player-surface/15 p-3 sm:p-4"
          aria-label="Movie preview and file"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-semibold">Movie</h4>
            {selectedFile && (
              <span className="text-xs opacity-70">
                Local file only · not uploaded
              </span>
            )}
          </div>

          {objectUrl ? (
            <video
              ref={videoRef}
              src={objectUrl}
              playsInline
              preload="metadata"
              className="aspect-video w-full rounded-lg bg-black object-contain"
              aria-label="Local movie preview"
              onLoadedMetadata={(event) => {
                const video = event.currentTarget;
                setFileReady(true);
                setDurationMs(
                  Number.isFinite(video.duration) ? video.duration * 1000 : 0,
                );
                setPositionMs(video.currentTime * 1000);
              }}
              onTimeUpdate={(event) =>
                setPositionMs(event.currentTarget.currentTime * 1000)
              }
              onError={(event) => {
                setFileReady(false);
                const code = event.currentTarget.error?.code;
                setMediaError(
                  code === MediaError.MEDIA_ERR_DECODE
                    ? "The browser cannot decode this movie. Try a supported MP4 codec."
                    : "This movie file could not be loaded or played.",
                );
              }}
              onEnded={(event) => {
                const video = event.currentTarget;
                if (!publishedRef.current) return;
                onPlaybackUpdate(
                  "paused",
                  video.currentTime * 1000,
                  video.playbackRate,
                );
                setNotice("The movie ended; the room is paused at the end.");
              }}
              onPlay={() => setMoviePlaying(true)}
              onPause={() => setMoviePlaying(false)}
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-lg bg-black/70 p-6 text-center">
              <p className="text-sm opacity-80">
                Select a local video file to preview it. The original file is
                not uploaded.
              </p>
            </div>
          )}

          <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label
              htmlFor="host-movie-file"
              className="flex min-h-12 min-w-0 cursor-pointer flex-col justify-center rounded-lg border border-on-player-surface/30 px-4 py-2 hover:bg-on-player-surface/10"
            >
              <span className="font-semibold">
                {selectedFile ? "Choose another video" : "Choose local video"}
              </span>
              <span
                className="break-all text-sm opacity-70 sm:truncate"
                title={selectedFile?.name}
              >
                {selectedFile?.name ?? "Select a video from this device"}
              </span>
            </label>
            <input
              id="host-movie-file"
              className="sr-only"
              type="file"
              accept="video/*"
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void selectFile(file);
              }}
            />
            {!movieTracksPublished ? (
              <Button
                size="lg"
                className="min-h-12 w-full sm:w-auto"
                disabled={
                  !fileReady ||
                  busy ||
                  mediaState !== "connected" ||
                  !controlsConnected ||
                  !participant.permissions.movieShare
                }
                onClick={() => void startStreaming()}
              >
                <Play data-icon="inline-start" />
                {startBusy ? "Starting…" : "Start streaming"}
              </Button>
            ) : (
              <Button
                size="lg"
                variant="destructive"
                className="min-h-12 w-full sm:w-auto"
                disabled={busy}
                onClick={() => void stopStreaming()}
              >
                Stop streaming
              </Button>
            )}
          </div>
          {selectedFile && !fileReady && (
            <p className="text-sm opacity-80" role="status">
              Waiting for browser media metadata.
            </p>
          )}
        </section>

        <section
          className="grid min-w-0 gap-3 rounded-lg border border-on-player-surface/15 p-3 sm:p-4"
          aria-label="Movie playback controls"
        >
          <h4 className="font-semibold">Playback</h4>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              disabled={
                !movieTracksPublished ||
                busy ||
                !controlsConnected ||
                !participant.permissions.playbackControl ||
                !participant.permissions.seek
              }
              onClick={() => skipMovie(-10)}
            >
              <SkipBack data-icon="inline-start" />
              Back 10 sec
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="min-h-11 w-full sm:w-auto"
              disabled={
                !movieTracksPublished ||
                busy ||
                !controlsConnected ||
                !participant.permissions.playbackControl
              }
              onClick={() => void togglePlayback()}
            >
              {moviePlaying ? (
                <Pause data-icon="inline-start" />
              ) : (
                <Play data-icon="inline-start" />
              )}
              {moviePlaying ? "Pause" : "Play"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              disabled={
                !movieTracksPublished ||
                busy ||
                !controlsConnected ||
                !participant.permissions.playbackControl ||
                !participant.permissions.seek
              }
              onClick={() => skipMovie(10)}
            >
              <SkipForward data-icon="inline-start" />
              Forward 10 sec
            </Button>
          </div>

          <label className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span>Seek</span>
            <input
              type="range"
              min={0}
              max={Math.max(durationMs, 1)}
              step={250}
              value={Math.min(positionMs, durationMs)}
              disabled={
                !movieTracksPublished ||
                !durationMs ||
                busy ||
                !controlsConnected ||
                !participant.permissions.playbackControl ||
                !participant.permissions.seek
              }
              aria-label="Movie position"
              className="min-h-11 min-w-0 flex-1 accent-primary"
              onChange={(event) => seekMovie(Number(event.currentTarget.value))}
              onPointerUp={commitSeek}
              onKeyUp={commitSeek}
            />
            <span className="font-mono text-xs">
              {Math.floor(positionMs / 60000)}:
              {String(Math.floor((positionMs % 60000) / 1000)).padStart(2, "0")}
            </span>
          </label>

          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <Volume2 aria-hidden="true" />
              <span>Host volume · local</span>
              <span className="w-10 text-right">
                {Math.round(volume * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label="Host movie volume"
                className="col-span-3 min-h-11 min-w-0 w-full accent-primary"
                onChange={(event) =>
                  setMovieVolume(Number(event.currentTarget.value))
                }
              />
            </label>
            <label className="flex min-w-0 items-center justify-between gap-3 text-sm">
              <span>Playback speed</span>
              <select
                className="min-h-11 min-w-20 rounded border border-on-player-surface/30 bg-transparent px-2 py-1"
                aria-label="Movie playback speed"
                value={videoRef.current?.playbackRate ?? 1}
                disabled={
                  !movieTracksPublished ||
                  busy ||
                  !controlsConnected ||
                  !participant.permissions.playbackRate
                }
                onChange={(event) =>
                  setPlaybackRate(Number(event.currentTarget.value))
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
        </section>

        <section
          className="grid min-w-0 gap-3 border-t border-on-player-surface/20 pt-4"
          aria-label="Host camera and microphone controls"
        >
          <div>
            <h4 className="font-semibold">Camera and microphone</h4>
            <p className="text-sm opacity-75">
              These publish separately from the movie tracks.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 w-full"
              disabled={
                !participant.permissions.camera ||
                mediaState !== "connected" ||
                busy
              }
              onClick={() => void toggleCamera()}
            >
              {cameraEnabled ? (
                <CameraOff data-icon="inline-start" />
              ) : (
                <Camera data-icon="inline-start" />
              )}
              {cameraEnabled ? "Camera off" : "Camera on"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 w-full"
              disabled={
                !participant.permissions.microphone ||
                mediaState !== "connected" ||
                busy
              }
              onClick={() => void toggleMicrophone()}
            >
              {microphoneEnabled ? (
                <MicOff data-icon="inline-start" />
              ) : (
                <Mic data-icon="inline-start" />
              )}
              {microphoneEnabled ? "Mute microphone" : "Enable microphone"}
            </Button>
          </div>
        </section>
      </div>

      {pageHidden && movieTracksPublished && (
        <p className="rounded-lg border border-outline-variant bg-secondary-container p-3 text-sm text-secondary-foreground">
          Keep this browser tab open and in the foreground. Mobile browsers may
          pause playback or capture when you switch apps or lock the screen.
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-text-secondary">
          {notice}
        </p>
      )}
      {mediaError && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
        >
          {mediaError}
        </p>
      )}
      {remoteAudioBlocked && (
        <Button
          size="lg"
          variant="secondary"
          className="min-h-11"
          onClick={() => void enableGuestAudio()}
        >
          Enable guest audio
        </Button>
      )}
      {remoteAudioTracks.map((item) => (
        <RemoteAudio
          key={trackKey(item)}
          item={item}
          retrySignal={audioRetrySignal}
          onPlaybackBlocked={reportRemoteAudioBlocked}
        />
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        {remoteCameraTracks.map((item) => (
          <RemoteVideo key={trackKey(item)} item={item} />
        ))}
      </div>
      {mediaState === "reconnecting" && (
        <p role="status" className="text-sm text-text-secondary">
          Reconnecting to LiveKit. Published tracks are managed by LiveKit while
          this browser session remains active.
        </p>
      )}
    </section>
  );
}
