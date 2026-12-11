"use client";

import {
  FastForward,
  Maximize,
  Minimize,
  Pause,
  Play,
  Rewind,
  UsersRound,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { RoomEvent, RoomParticipant } from "@stream-kwik/shared";

const playbackRates = [0.5, 0.75, 1, 1.25, 1.5, 2];

type Props = {
  children: ReactNode;
  isPlaying: boolean;
  currentTimeMs: number;
  durationMs: number | null;
  playbackRate: number;
  controlsEnabled: boolean;
  seekEnabled: boolean;
  playbackRateEnabled: boolean;
  onTogglePlayback: () => void;
  onSkip: (seconds: -10 | 10) => void;
  onSeek?: (positionMs: number) => void;
  onSeekPreview?: (positionMs: number) => void;
  volume?: number;
  volumeEnabled?: boolean;
  onVolumeChange?: (volume: number) => void;
  onPlaybackRateChange?: (rate: number) => void;
  fullscreenExtras?: ReactNode;
  participantsPanel?: ReactNode;
  floatingOverlay?: ReactNode;
  chatDrawer?: ReactNode;
  reactions?: Extract<RoomEvent, { type: "reaction.received" }>[];
  participants?: RoomParticipant[];
};

function formatTime(positionMs: number | null) {
  if (positionMs === null || !Number.isFinite(positionMs)) return "--:--";
  const totalSeconds = Math.floor(Math.max(0, positionMs) / 1000);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

function ControlButton({
  label,
  children,
  onClick,
  disabled = false,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white shadow-lg backdrop-blur-md transition-[background-color,transform,opacity] duration-150 hover:bg-black/80 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className}`}
    >
      {children}
    </button>
  );
}

export function MoviePlayer({
  children,
  isPlaying,
  currentTimeMs,
  durationMs,
  playbackRate,
  controlsEnabled,
  seekEnabled,
  playbackRateEnabled,
  onTogglePlayback,
  onSkip,
  onSeek,
  onSeekPreview,
  volume,
  volumeEnabled = true,
  onVolumeChange,
  onPlaybackRateChange,
  fullscreenExtras,
  participantsPanel,
  floatingOverlay,
  chatDrawer,
  reactions = [],
  participants = [],
}: Props) {
  const playerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastVolumeRef = useRef(1);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [scrubPositionMs, setScrubPositionMs] = useState<number | null>(null);
  const [fullscreenNotice, setFullscreenNotice] = useState("");

  const isFullscreen = nativeFullscreen || fallbackFullscreen;
  const currentVolume = volume ?? 1;
  const hasVolumeControl =
    volume !== undefined && typeof onVolumeChange === "function";
  const hiddenWhilePlaying = !controlsVisible && isPlaying;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (!isPlaying) return;
    hideTimerRef.current = window.setTimeout(() => {
      if (!overlayRef.current?.contains(document.activeElement)) {
        setControlsVisible(false);
      }
    }, 2800);
  }, [clearHideTimer, isPlaying]);

  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      clearHideTimer();
      return;
    }
    showControls();
    return clearHideTimer;
  }, [clearHideTimer, isPlaying, showControls]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setNativeFullscreen(
        document.fullscreenElement === playerRef.current,
      );
      if (!document.fullscreenElement) {
        setFallbackFullscreen(false);
        setParticipantsOpen(false);
      }
      showControls();
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [showControls]);

  useEffect(() => {
    if (!fallbackFullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFallbackFullscreen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [fallbackFullscreen]);

  useEffect(() => {
    if (volume !== undefined && volume > 0) lastVolumeRef.current = volume;
  }, [volume]);


useEffect(() => {
  return () => {
    clearHideTimer();
  };
}, [clearHideTimer]);


  async function toggleFullscreen() {
    const player = playerRef.current;
    if (!player) return;
    setFullscreenNotice("");
    showControls();

    if (isFullscreen) {
      if (document.fullscreenElement === player && document.exitFullscreen) {
        try {
          await document.exitFullscreen();
          setFallbackFullscreen(false);
        } catch {
          setFullscreenNotice("Use Escape to leave fullscreen on this browser.");
        }
      } else {
        setFallbackFullscreen(false);
        setParticipantsOpen(false);
      }
      return;
    }

    if (!player.requestFullscreen) {
      setFallbackFullscreen(true);
      setFullscreenNotice(
        "Native fullscreen is unavailable; using expanded player view.",
      );
      return;
    }

    try {
      await player.requestFullscreen({ navigationUI: "hide" });
      setFallbackFullscreen(false);
    } catch {
      setFallbackFullscreen(true);
      setFullscreenNotice(
        "Native fullscreen was blocked; using expanded player view.",
      );
    }
  }

  function updateVolume(nextVolume: number) {
    if (!onVolumeChange || !Number.isFinite(nextVolume)) return;
    onVolumeChange(Math.max(0, Math.min(1, nextVolume)));
  }

  function toggleMute() {
    if (!hasVolumeControl || !onVolumeChange || !volumeEnabled) return;
    updateVolume(
      currentVolume > 0 ? 0 : Math.max(0.35, lastVolumeRef.current),
    );
  }

  function commitSeek(positionMs: number) {
    onSeek?.(positionMs);
    setScrubPositionMs(null);
  }

 function handlePlayerPointerDown(
  event: React.PointerEvent<HTMLDivElement>,
) {
  const target = event.target;

  // Actual controls par click karne se hide/show toggle nahi hoga.
  if (
    target instanceof Element &&
    target.closest(
      "button, input, select, textarea, a, [role='button']",
    )
  ) {
    return;
  }

  // Empty video area par click/tap.
  if (isPlaying && controlsVisible) {
    clearHideTimer();
    setControlsVisible(false);
  } else {
    showControls();
  }
}

  const rootClassName = isFullscreen
    ? "fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col overflow-hidden rounded-none bg-black text-white"
    : "relative w-full min-w-0 text-white";
  const frameClassName = isFullscreen
    ? "sk-player-shell relative min-h-0 w-full flex-1 overflow-hidden rounded-none bg-black"
    : "sk-player-shell relative aspect-video w-full overflow-hidden";
  const participantsClassName = participantsOpen
    ? "absolute right-3 top-14 z-30 max-h-[65dvh] w-[min(20rem,calc(100vw-1.5rem))] overflow-auto rounded-xl border border-white/15 bg-black/85 p-3 shadow-2xl backdrop-blur-md"
    : "hidden";

  return (
    <div
      ref={playerRef}
      role="region"
      aria-label="Movie player"
      className={rootClassName}
    onPointerMove={(event) => {
        if (event.pointerType === "mouse") {
          showControls();
        }
      }}
      onPointerDown={handlePlayerPointerDown}
      onFocusCapture={showControls}
      onBlurCapture={() => window.setTimeout(showControls, 0)}
    >
      <div className={frameClassName}>
        {children}
        {floatingOverlay && (
          <div className="sk-camera-layer" aria-label="Floating participant cameras">
            {floatingOverlay}
          </div>
        )}
        {reactions.length > 0 && (
          <div className="sk-movie-reaction-layer" aria-live="polite" aria-label="Live reactions">
            {reactions.slice(-8).map((reaction, index) => {
              const sender = participants.find((person) => person.id === reaction.participantId);
              return (
                <span
                  key={`${reaction.createdAt}-${reaction.participantId}-${index}`}
                  className="sk-movie-reaction"
                  style={{ left: `${12 + ((index * 17) % 76)}%`, animationDelay: `${(index % 3) * 90}ms` }}
                  title={sender?.displayName ?? "Participant"}
                >
                  {reaction.reaction}
                </span>
              );
            })}
          </div>
        )}
        {isFullscreen && chatDrawer && (
          <>
            <button
              type="button"
              className="sk-fullscreen-chat-handle"
              aria-label={chatOpen ? "Close chat" : "Open chat"}
              aria-expanded={chatOpen}
              onClick={() => setChatOpen((open) => !open)}
            >
              <span />
            </button>
            <aside className={`sk-fullscreen-chat-drawer ${chatOpen ? "is-open" : ""}`} aria-label="Room chat">
              {chatDrawer}
            </aside>
          </>
        )}
        {fullscreenNotice && isFullscreen && (
          <p
            role="status"
            className="absolute left-3 top-3 z-20 max-w-[75%] rounded-lg bg-black/75 px-3 py-2 text-xs text-white/90 backdrop-blur-md"
          >
            {fullscreenNotice}
          </p>
        )}

        <div
          ref={overlayRef}
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-300 ${hiddenWhilePlaying ? "opacity-0" : "opacity-100"}`}
        >
          {fullscreenExtras && isFullscreen && (
            <div className="pointer-events-auto absolute left-3 top-3 flex items-center gap-2">
              {fullscreenExtras}
            </div>
          )}

          {participantsPanel && (
            <ControlButton
              label={participantsOpen ? "Hide participants" : "Show participants"}
              onClick={() => setParticipantsOpen((open) => !open)}
              className="pointer-events-auto absolute right-3 top-3 size-10"
            >
              {participantsOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <UsersRound className="size-5" aria-hidden="true" />
              )}
            </ControlButton>
          )}

          <div className="pointer-events-auto absolute left-1/2 top-[43%] flex -translate-x-1/2 -translate-y-1/2 items-center gap-4 sm:gap-8">
            <ControlButton
              label="Back 10 seconds"
              onClick={() => onSkip(-10)}
              disabled={!controlsEnabled || !seekEnabled}
              className="size-12 sm:size-14"
            >
              <Rewind className="size-5 sm:size-6" aria-hidden="true" />
            </ControlButton>
            <ControlButton
              label={isPlaying ? "Pause movie" : "Play movie"}
              onClick={onTogglePlayback}
              disabled={!controlsEnabled}
              className="size-16 sm:size-[4.5rem]"
            >
              {isPlaying ? (
                <Pause className="size-7 sm:size-8" aria-hidden="true" />
              ) : (
                <Play className="ml-1 size-7 sm:size-8" aria-hidden="true" />
              )}
            </ControlButton>
            <ControlButton
              label="Forward 10 seconds"
              onClick={() => onSkip(10)}
              disabled={!controlsEnabled || !seekEnabled}
              className="size-12 sm:size-14"
            >
              <FastForward className="size-5 sm:size-6" aria-hidden="true" />
            </ControlButton>
          </div>

          <div className="pointer-events-auto absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-12 sm:px-5 sm:pb-4">
            <div className="flex min-w-0 items-center gap-2 text-xs text-white/90">
              <span className="shrink-0 font-mono">
                {formatTime(scrubPositionMs ?? currentTimeMs)}
              </span>
              {durationMs !== null && durationMs > 0 ? (
                <input
                  type="range"
                  min={0}
                  max={durationMs}
                  step={100}
                  value={Math.min(scrubPositionMs ?? currentTimeMs, durationMs)}
                  disabled={!controlsEnabled || !seekEnabled}
                  aria-label="Movie playback progress"
                  className="h-5 min-w-0 flex-1 cursor-pointer accent-white disabled:cursor-not-allowed disabled:opacity-50"
                  onChange={(event) => {
                    const position = Number(event.currentTarget.value);
                    setScrubPositionMs(position);
                    onSeekPreview?.(position);
                  }}
                  onPointerUp={() => {
                    if (scrubPositionMs !== null) commitSeek(scrubPositionMs);
                  }}
                  onKeyUp={() => {
                    if (scrubPositionMs !== null) commitSeek(scrubPositionMs);
                  }}
                  onBlur={() => {
                    if (scrubPositionMs !== null) commitSeek(scrubPositionMs);
                  }}
                />
              ) : (
                <div
                  className="h-1 min-w-0 flex-1 rounded-full bg-white/30"
                  role="img"
                  aria-label="Movie duration is not available to this participant"
                  title="Movie duration is not shared with guests."
                />
              )}
              <span className="shrink-0 font-mono">
                {formatTime(durationMs)}
              </span>
            </div>

            <div className="mt-1 flex min-w-0 items-center gap-1 sm:gap-2">
              <ControlButton
                label={isPlaying ? "Pause movie" : "Play movie"}
                onClick={onTogglePlayback}
                disabled={!controlsEnabled}
                className="size-10"
              >
                {isPlaying ? (
                  <Pause className="size-5" aria-hidden="true" />
                ) : (
                  <Play className="ml-0.5 size-5" aria-hidden="true" />
                )}
              </ControlButton>

              {hasVolumeControl && (
                <div className="flex min-w-0 items-center gap-1">
                  <ControlButton
                    label={currentVolume > 0 ? "Mute movie audio" : "Unmute movie audio"}
                    onClick={toggleMute}
                    disabled={!volumeEnabled}
                    className="size-10"
                  >
                    {currentVolume === 0 ? (
                      <VolumeX className="size-5" aria-hidden="true" />
                    ) : currentVolume < 0.5 ? (
                      <Volume1 className="size-5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="size-5" aria-hidden="true" />
                    )}
                  </ControlButton>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={currentVolume}
                    disabled={!volumeEnabled}
                    aria-label="Movie volume"
                    className="h-4 w-16 cursor-pointer accent-white disabled:opacity-50 sm:w-24"
                    onChange={(event) =>
                      updateVolume(Number(event.currentTarget.value))
                    }
                  />
                </div>
              )}

              <div className="ml-auto flex min-w-0 items-center gap-1">
                {onPlaybackRateChange && (
                  <label className="flex h-10 items-center rounded-full border border-white/15 bg-black/60 px-2 backdrop-blur-md">
                    <span className="sr-only">Playback speed</span>
                    <select
                      aria-label="Playback speed"
                      value={playbackRate}
                      disabled={!controlsEnabled || !playbackRateEnabled}
                      className="h-9 min-w-0 appearance-none bg-transparent px-1 text-xs text-white outline-none disabled:opacity-50"
                      onChange={(event) =>
                        onPlaybackRateChange(Number(event.currentTarget.value))
                      }
                    >
                      {playbackRates.map((rate) => (
                        <option
                          key={rate}
                          value={rate}
                          className="bg-slate-950 text-white"
                        >
                          {rate}×
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <ControlButton
                  label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  onClick={() => void toggleFullscreen()}
                  className="size-10"
                >
                  {isFullscreen ? (
                    <Minimize className="size-5" aria-hidden="true" />
                  ) : (
                    <Maximize className="size-5" aria-hidden="true" />
                  )}
                </ControlButton>
              </div>
            </div>
          </div>
        </div>
      </div>

      {participantsPanel && (
        <div className={`${participantsClassName} ${isFullscreen ? "" : "top-12"}`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white">
              Participants on camera
            </p>
            {isFullscreen && (
              <ControlButton
                label="Close participants"
                onClick={() => setParticipantsOpen(false)}
                className="size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </ControlButton>
            )}
          </div>
          {participantsPanel}
        </div>
      )}
    </div>
  );
}
