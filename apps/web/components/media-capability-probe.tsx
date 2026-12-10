"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type CheckResult = "not-run" | "pass" | "fail" | "unavailable";

type PlaybackChecks = {
  pause: CheckResult;
  resume: CheckResult;
  seek: CheckResult;
};

type TrackSnapshot = {
  kind: string;
  readyState: MediaStreamTrackState;
  settings: MediaTrackSettings;
};

type VideoFrameElement = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

const initialPlaybackChecks: PlaybackChecks = {
  pause: "not-run",
  resume: "not-run",
  seek: "not-run",
};

function wait(milliseconds: number) {
  return new Promise<void>((resolve) =>
    window.setTimeout(resolve, milliseconds),
  );
}

function seekTo(video: HTMLVideoElement, target: number) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener("seeked", onSeeked);
    };
    const timeout = window.setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      reject(new Error("The browser did not complete the seek in time."));
    }, 3000);
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    try {
      video.currentTime = target;
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

function describeFileError(video: HTMLVideoElement) {
  switch (video.error?.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "Playback was stopped before the file finished loading.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "The browser encountered an error reading the local file.";
    case MediaError.MEDIA_ERR_DECODE:
      return "The browser could not decode this file or one of its codecs.";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "This file type or codec is not supported by this browser.";
    default:
      return "The selected file could not be played.";
  }
}

function formatSettings(settings: MediaTrackSettings) {
  const details = [
    settings.width && settings.height
      ? `${settings.width} × ${settings.height}`
      : null,
    settings.frameRate ? `${settings.frameRate.toFixed(1)} fps` : null,
    settings.sampleRate ? `${settings.sampleRate} Hz` : null,
    settings.channelCount ? `${settings.channelCount} channels` : null,
  ].filter(Boolean);
  return details.length ? details.join(" · ") : "No settings reported";
}

function CheckLabel({ result }: { result: CheckResult }) {
  const labels: Record<CheckResult, string> = {
    "not-run": "Not tested",
    pass: "Pass",
    fail: "Failed",
    unavailable: "Unavailable",
  };
  const classes: Record<CheckResult, string> = {
    "not-run": "bg-muted text-muted-foreground",
    pass: "bg-secondary-container text-secondary-foreground",
    fail: "bg-destructive/10 text-destructive",
    unavailable: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full px-3 text-sm font-medium ${classes[result]}`}
    >
      {labels[result]}
    </span>
  );
}

export function MediaCapabilityProbe() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const frameCallbackRef = useRef<number | null>(null);
  const frameTimerRef = useRef<number | null>(null);
  const sampleTimerRef = useRef<number | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);
  const rmsRef = useRef(0);
  const monitoringRef = useRef(false);
  const [fileName, setFileName] = useState("");
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [fileReady, setFileReady] = useState(false);
  const [fileError, setFileError] = useState("");
  const [probeError, setProbeError] = useState("");
  const [captureStarted, setCaptureStarted] = useState(false);
  const [captureStopped, setCaptureStopped] = useState(false);
  const [capturedTracks, setCapturedTracks] = useState<TrackSnapshot[]>([]);
  const [frameCount, setFrameCount] = useState(0);
  const [audioRms, setAudioRms] = useState<number | null>(null);
  const [audioActive, setAudioActive] = useState<boolean | null>(null);
  const [playbackChecks, setPlaybackChecks] = useState<PlaybackChecks>(
    initialPlaybackChecks,
  );
  const [behaviorBusy, setBehaviorBusy] = useState(false);
  const [captureSupported, setCaptureSupported] = useState<boolean | null>(
    null,
  );

  const stopCapture = useCallback(async () => {
    monitoringRef.current = false;
    if (frameCallbackRef.current !== null && videoRef.current) {
      (videoRef.current as VideoFrameElement).cancelVideoFrameCallback?.(
        frameCallbackRef.current,
      );
    }
    if (frameTimerRef.current !== null) {
      window.clearInterval(frameTimerRef.current);
    }
    if (sampleTimerRef.current !== null) {
      window.clearInterval(sampleTimerRef.current);
    }
    if (meterFrameRef.current !== null) {
      window.cancelAnimationFrame(meterFrameRef.current);
    }
    frameCallbackRef.current = null;
    frameTimerRef.current = null;
    sampleTimerRef.current = null;
    meterFrameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const audioContext = audioContextRef.current;
    audioContextRef.current = null;
    analyserRef.current = null;
    let closeError: unknown;
    try {
      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close();
      }
    } catch (error) {
      closeError = error;
    } finally {
      setCapturedTracks((tracks) =>
        tracks.map((track) => ({ ...track, readyState: "ended" })),
      );
      setCaptureStopped(true);
    }
    if (closeError) throw closeError;
  }, []);

  const releaseFile = useCallback(async () => {
    await stopCapture();
    videoRef.current?.pause();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setObjectUrl(null);
    setFileName("");
    setFileReady(false);
    setCaptureStarted(false);
    setCaptureStopped(false);
    setCapturedTracks([]);
    setFrameCount(0);
    setAudioRms(null);
    setAudioActive(null);
    frameCountRef.current = 0;
    rmsRef.current = 0;
    setPlaybackChecks(initialPlaybackChecks);
  }, [stopCapture]);

  useEffect(() => {
    return () => {
      monitoringRef.current = false;
      if (frameCallbackRef.current !== null && videoRef.current) {
        (videoRef.current as VideoFrameElement).cancelVideoFrameCallback?.(
          frameCallbackRef.current,
        );
      }
      if (frameTimerRef.current !== null) {
        window.clearInterval(frameTimerRef.current);
      }
      if (sampleTimerRef.current !== null) {
        window.clearInterval(sampleTimerRef.current);
      }
      if (meterFrameRef.current !== null) {
        window.cancelAnimationFrame(meterFrameRef.current);
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      const audioContext = audioContextRef.current;
      if (audioContext && audioContext.state !== "closed") {
        void audioContext.close().catch((error: unknown) => {
          console.error(
            "Could not close the media probe audio context.",
            error,
          );
        });
      }
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function chooseFile(file: File | undefined) {
    if (!file) return;
    setFileError("");
    setProbeError("");
    if (file.type && !file.type.startsWith("video/")) {
      setFileError("Choose a video file. No file was loaded.");
      return;
    }
    void releaseFile()
      .then(() => {
        const url = URL.createObjectURL(file);
        objectUrlRef.current = url;
        setObjectUrl(url);
        setFileName(file.name);
      })
      .catch((error: unknown) => {
        setProbeError(
          error instanceof Error
            ? error.message
            : "The previous capture could not be stopped.",
        );
      });
  }

  function readFrameProgress(video: HTMLVideoElement) {
    const frameVideo = video as VideoFrameElement;
    if (frameVideo.requestVideoFrameCallback) {
      const onFrame = () => {
        if (!monitoringRef.current) return;
        frameCountRef.current += 1;
        frameCallbackRef.current =
          frameVideo.requestVideoFrameCallback?.(onFrame) ?? null;
      };
      frameCallbackRef.current = frameVideo.requestVideoFrameCallback(onFrame);
      return true;
    }
    const qualityVideo = video as HTMLVideoElement & {
      getVideoPlaybackQuality?: () => { totalVideoFrames: number };
    };
    if (!qualityVideo.getVideoPlaybackQuality) return false;
    let previousFrames =
      qualityVideo.getVideoPlaybackQuality().totalVideoFrames;
    frameTimerRef.current = window.setInterval(() => {
      const currentFrames =
        qualityVideo.getVideoPlaybackQuality?.().totalVideoFrames ??
        previousFrames;
      frameCountRef.current += Math.max(0, currentFrames - previousFrames);
      previousFrames = currentFrames;
    }, 250);
    return true;
  }

  async function startCaptureTest() {
    const video = videoRef.current;
    if (!video || !fileReady) return;
    setProbeError("");
    setPlaybackChecks(initialPlaybackChecks);

    const captureVideo = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const capture = captureVideo.captureStream ?? captureVideo.mozCaptureStream;
    setCaptureSupported(Boolean(capture));
    if (!capture) {
      setProbeError(
        "This browser does not implement HTMLMediaElement.captureStream().",
      );
      return;
    }
    if (streamRef.current) {
      setProbeError("Stop the current capture test before starting another.");
      return;
    }

    try {
      frameCountRef.current = 0;
      rmsRef.current = 0;
      const stream = capture.call(video);
      streamRef.current = stream;
      const initialTracks = stream.getTracks();
      setCapturedTracks(
        initialTracks.map((track) => ({
          kind: track.kind,
          readyState: track.readyState,
          settings: track.getSettings(),
        })),
      );
      setCaptureStarted(true);
      setCaptureStopped(false);
      monitoringRef.current = true;

      const supportsFrameCount = readFrameProgress(video);
      if (typeof window.AudioContext === "function") {
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
      }

      const playPromise = video.play();
      const resumePromise = audioContextRef.current?.resume();
      await Promise.all([playPromise, resumePromise]);
      setCaptureSupported(true);
      const observationErrors: string[] = [];
      if (!stream.getVideoTracks().length) {
        observationErrors.push(
          "The captured stream does not contain a video track. The file is not ready to share.",
        );
      }
      if (!supportsFrameCount) {
        observationErrors.push(
          "This browser exposes no supported decoded-frame counter.",
        );
      }
      if (observationErrors.length) setProbeError(observationErrors.join(" "));

      const samples = new Float32Array(2048);
      let audioMeterStarted = false;
      const sampleAudio = () => {
        if (!monitoringRef.current) return;
        const analyser = analyserRef.current;
        if (analyser) {
          analyser.getFloatTimeDomainData(samples);
          let sumSquares = 0;
          for (const sample of samples) sumSquares += sample * sample;
          rmsRef.current = Math.sqrt(sumSquares / samples.length);
        }
        meterFrameRef.current = window.requestAnimationFrame(sampleAudio);
      };
      sampleTimerRef.current = window.setInterval(() => {
        const activeTracks = streamRef.current?.getTracks() ?? [];
        setCapturedTracks(
          activeTracks.map((track) => ({
            kind: track.kind,
            readyState: track.readyState,
            settings: track.getSettings(),
          })),
        );
        setFrameCount(frameCountRef.current);
        let analyser = analyserRef.current;
        const audioTrack = streamRef.current?.getAudioTracks()[0];
        if (
          !analyser &&
          audioTrack &&
          audioContextRef.current &&
          audioTrack.readyState === "live"
        ) {
          analyser = audioContextRef.current.createAnalyser();
          analyser.fftSize = samples.length;
          audioContextRef.current
            .createMediaStreamSource(new MediaStream([audioTrack]))
            .connect(analyser);
          analyserRef.current = analyser;
        }
        if (analyser) {
          if (!audioMeterStarted) {
            audioMeterStarted = true;
            meterFrameRef.current = window.requestAnimationFrame(sampleAudio);
          }
          setAudioRms(rmsRef.current);
          if (rmsRef.current > 0.005) setAudioActive(true);
        }
      }, 500);
    } catch (error) {
      let message =
        error instanceof Error
          ? error.message
          : "The browser could not start local media capture.";
      try {
        await stopCapture();
      } catch (cleanupError) {
        message += ` Capture cleanup also failed: ${
          cleanupError instanceof Error
            ? cleanupError.message
            : String(cleanupError)
        }`;
      }
      setCaptureStarted(false);
      setProbeError(message);
    }
  }

  async function runPlaybackChecks() {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || behaviorBusy) return;
    setBehaviorBusy(true);
    setProbeError("");
    const results: PlaybackChecks = { ...initialPlaybackChecks };
    try {
      if (video.paused) await video.play();
      const framesAtPause = frameCountRef.current;
      video.pause();
      await wait(800);
      results.pause =
        video.paused && frameCountRef.current - framesAtPause <= 1
          ? "pass"
          : "fail";
      setPlaybackChecks({ ...results });

      const framesAtResume = frameCountRef.current;
      await video.play();
      await wait(1200);
      results.resume =
        !video.paused && frameCountRef.current > framesAtResume
          ? "pass"
          : "fail";
      setPlaybackChecks({ ...results });

      if (!Number.isFinite(video.duration) || video.duration < 1) {
        results.seek = "unavailable";
      } else {
        const target = Math.min(
          video.duration - 0.25,
          Math.max(0.25, video.duration * 0.35),
        );
        await seekTo(video, target);
        results.seek =
          Math.abs(video.currentTime - target) < 1 &&
          stream.getTracks().every((track) => track.readyState === "live")
            ? "pass"
            : "fail";
      }
      setPlaybackChecks({ ...results });
    } catch (error) {
      setProbeError(
        error instanceof Error
          ? error.message
          : "The playback behavior checks could not complete.",
      );
      setPlaybackChecks(results);
    } finally {
      setBehaviorBusy(false);
    }
  }

  const audioTrackPresent = capturedTracks.some(
    (track) => track.kind === "audio",
  );
  const videoTrackPresent = capturedTracks.some(
    (track) => track.kind === "video",
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-2xl font-semibold">
            1. Select a local video
          </h2>
          <p className="text-sm leading-6 text-text-secondary">
            The file stays in this browser. Selecting it does not start capture
            or send it to a server.
          </p>
        </div>
        <label
          htmlFor="media-probe-file"
          className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-4 py-3 text-center text-base font-semibold hover:bg-muted"
        >
          Choose video file
        </label>
        <input
          id="media-probe-file"
          className="sr-only"
          type="file"
          accept="video/*"
          onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
        />
        {fileName && (
          <p className="break-all text-sm text-text-secondary" role="status">
            Selected: {fileName}
          </p>
        )}
        {fileError && (
          <p className="text-sm text-destructive" role="alert">
            {fileError}
          </p>
        )}
        {objectUrl && (
          <video
            ref={videoRef}
            className="aspect-video w-full rounded-xl bg-player-surface"
            src={objectUrl}
            controls
            playsInline
            preload="metadata"
            onLoadedMetadata={() => {
              setFileReady(true);
              setFileError("");
            }}
            onError={(event) => {
              setFileReady(false);
              setFileError(describeFileError(event.currentTarget));
            }}
          />
        )}
        {objectUrl && !fileReady && !fileError && (
          <p className="text-sm text-text-secondary" role="status">
            Loading local file metadata…
          </p>
        )}
        <button
          type="button"
          className="min-h-12 rounded-lg bg-primary px-5 py-3 text-base font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!fileReady || captureStarted}
          onClick={() => void startCaptureTest()}
        >
          Start capture test
        </button>
      </section>

      <section
        className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-8"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-2xl font-semibold">
            2. Capture observations
          </h2>
        </div>
        <p className="text-sm font-medium">
          captureStream API:{" "}
          {captureSupported === null
            ? "Not checked"
            : captureSupported
              ? "Available (not proof of working capture)"
              : "Unavailable"}
        </p>
        <p className="text-sm leading-6 text-text-secondary">
          A successful API check is not sufficient. Confirm live tracks, decoded
          frame progression, and audio activity below.
        </p>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-background p-4">
            <dt className="text-sm text-text-secondary">
              Captured video track
            </dt>
            <dd className="mt-1 font-semibold">
              {captureStarted
                ? videoTrackPresent
                  ? "Present"
                  : "Missing"
                : "—"}
            </dd>
          </div>
          <div className="rounded-lg bg-background p-4">
            <dt className="text-sm text-text-secondary">
              Captured audio track
            </dt>
            <dd className="mt-1 font-semibold">
              {captureStarted
                ? audioTrackPresent
                  ? "Present"
                  : "Missing"
                : "—"}
            </dd>
          </div>
          <div className="rounded-lg bg-background p-4">
            <dt className="text-sm text-text-secondary">
              Decoded video frames observed
            </dt>
            <dd className="mt-1 font-semibold">{frameCount}</dd>
          </div>
          <div className="rounded-lg bg-background p-4">
            <dt className="text-sm text-text-secondary">Captured audio RMS</dt>
            <dd className="mt-1 font-semibold">
              {audioRms === null ? "Not measured" : audioRms.toFixed(4)}
              {audioActive === true && " · non-zero activity observed"}
              {audioActive === false && " · no activity observed yet"}
            </dd>
          </div>
        </dl>
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">
            Track readiness and settings
          </h3>
          {capturedTracks.length ? (
            <ul className="flex flex-col gap-2">
              {capturedTracks.map((track) => (
                <li
                  key={track.kind}
                  className="break-words rounded-lg bg-background p-3 text-sm"
                >
                  <span className="font-semibold">{track.kind}</span>
                  {" · "}
                  {track.readyState}
                  {" · "}
                  {formatSettings(track.settings)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-secondary">
              Track details will appear after capture starts.
            </p>
          )}
        </div>
        {probeError && (
          <p className="text-sm text-destructive" role="alert">
            {probeError}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-2xl font-semibold">
            3. Playback and cleanup checks
          </h2>
          <p className="text-sm leading-6 text-text-secondary">
            The playback check briefly pauses, resumes, and seeks the selected
            video. Keep the test tab in the foreground while it runs.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["Pause freezes frames", playbackChecks.pause],
              ["Resume advances frames", playbackChecks.resume],
              ["Seek changes media time", playbackChecks.seek],
            ] as const
          ).map(([label, result]) => (
            <div
              key={label}
              className="flex min-h-20 items-center justify-between gap-3 rounded-lg bg-background p-4"
            >
              <span className="text-sm font-medium">{label}</span>
              <CheckLabel result={result} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            className="min-h-12 rounded-lg border border-border bg-background px-5 py-3 text-base font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!captureStarted || captureStopped || behaviorBusy}
            onClick={() => void runPlaybackChecks()}
          >
            {behaviorBusy ? "Checking playback…" : "Run playback checks"}
          </button>
          <button
            type="button"
            className="min-h-12 rounded-lg border border-border bg-background px-5 py-3 text-base font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!captureStarted || captureStopped}
            onClick={() =>
              void stopCapture().catch((error: unknown) => {
                setProbeError(
                  error instanceof Error
                    ? error.message
                    : "Capture tracks could not be stopped cleanly.",
                );
              })
            }
          >
            Stop capture and tracks
          </button>
        </div>
        {captureStopped && (
          <p
            className="text-sm font-medium text-secondary-foreground"
            role="status"
          >
            Capture tracks were stopped and are marked ended.
          </p>
        )}
      </section>

      <p className="text-sm leading-6 text-text-secondary">
        An audio track with no measured activity may be a silent part of the
        movie. Test a known audible segment before concluding that audio capture
        works. Track presence and non-zero audio activity do not prove LiveKit
        delivery or remote playback.
      </p>
    </div>
  );
}
