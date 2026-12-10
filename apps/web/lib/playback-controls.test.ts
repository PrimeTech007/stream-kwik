import { describe, expect, it, vi } from "vitest";
import { seekMovieBy } from "./playback-controls";

describe("seekMovieBy", () => {
  it("moves the host movie back and synchronizes its actual position", () => {
    const video = {
      currentTime: 37,
      duration: 90,
      paused: false,
      playbackRate: 1.5,
    };
    const onPlaybackUpdate = vi.fn();

    const positionMs = seekMovieBy(video, -10, onPlaybackUpdate);

    expect(video.currentTime).toBe(27);
    expect(positionMs).toBe(27000);
    expect(onPlaybackUpdate).toHaveBeenCalledWith("playing", 27000, 1.5);
  });

  it("clamps backward and forward seeks to the movie bounds", () => {
    const onPlaybackUpdate = vi.fn();
    const video = {
      currentTime: 5,
      duration: 90,
      paused: true,
      playbackRate: 1,
    };

    expect(seekMovieBy(video, -10, onPlaybackUpdate)).toBe(0);
    expect(video.currentTime).toBe(0);
    expect(onPlaybackUpdate).toHaveBeenLastCalledWith("paused", 0, 1);

    video.currentTime = 85;
    expect(seekMovieBy(video, 10, onPlaybackUpdate)).toBe(90000);
    expect(video.currentTime).toBe(90);
    expect(onPlaybackUpdate).toHaveBeenLastCalledWith("paused", 90000, 1);
  });
});
