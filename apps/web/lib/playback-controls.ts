export function seekMovieBy(
  video: Pick<
    HTMLVideoElement,
    "currentTime" | "duration" | "paused" | "playbackRate"
  >,
  offsetSeconds: number,
  onPlaybackUpdate: (
    status: "playing" | "paused",
    positionMs: number,
    playbackRate: number,
  ) => void,
) {
  if (!Number.isFinite(offsetSeconds)) return null;

  const duration = Number.isFinite(video.duration)
    ? video.duration
    : Number.POSITIVE_INFINITY;
  video.currentTime = Math.max(
    0,
    Math.min(duration, video.currentTime + offsetSeconds),
  );
  const positionMs = video.currentTime * 1000;
  onPlaybackUpdate(
    video.paused ? "paused" : "playing",
    positionMs,
    video.playbackRate,
  );
  return positionMs;
}
