import { describe, expect, it, vi } from "vitest";
import {
  Room,
  RoomEvent,
  Track,
  type LocalTrackPublication,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import {
  assertMoviePublishingAllowed,
  captureMovieTracks,
  LiveKitMediaSession,
} from "./index";

describe("movie capture and publication guards", () => {
  it("rejects movie publication without explicit server permissions", () => {
    expect(() => assertMoviePublishingAllowed({ movieShare: false })).toThrow(
      "not permitted",
    );
  });

  it("does not claim capture support if Chromium omits captureStream", () => {
    const video = {
      mozCaptureStream: undefined,
      captureStream: undefined,
    } as unknown as HTMLVideoElement;

    expect(() => captureMovieTracks(video)).toThrow("does not support");
  });

  it("stops an incomplete captured stream when its audio track is missing", () => {
    const videoTrack = {
      kind: "video",
      readyState: "live",
      stop: vi.fn(),
    } as unknown as MediaStreamTrack;
    const stream = {
      getVideoTracks: () => [videoTrack],
      getAudioTracks: () => [],
      getTracks: () => [videoTrack],
    } as unknown as MediaStream;
    const video = {
      captureStream: () => stream,
    } as unknown as HTMLVideoElement;

    expect(() => captureMovieTracks(video)).toThrow(
      "must provide live video and audio tracks",
    );
    expect(videoTrack.stop).toHaveBeenCalledOnce();
  });

  it("reports a failed LiveKit connection and disconnects the room", async () => {
    const room = new Room();
    const connectionError = new Error("signaling unavailable");
    const connect = vi
      .spyOn(room, "connect")
      .mockRejectedValue(connectionError);
    const disconnect = vi.spyOn(room, "disconnect").mockResolvedValue();
    const states: string[] = [];
    const session = new LiveKitMediaSession(
      { onConnectionState: (state) => states.push(state) },
      () => room,
    );

    await expect(
      session.connect("wss://livekit.invalid", "token"),
    ).rejects.toBe(connectionError);

    expect(connect).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(states).toEqual(["connecting", "disconnected"]);
    expect(session.connectionState).toBe("disconnected");
  });

  it("forwards actual LiveKit subscribe and publish events", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    vi.spyOn(room, "disconnect").mockResolvedValue();
    const subscribed = vi.fn();
    const published = vi.fn();
    const videoTrack = {
      readyState: "live",
      addEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const audioTrack = {
      readyState: "live",
      addEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const session = new LiveKitMediaSession(
      { onTrackSubscribed: subscribed, onTrackPublished: published },
      () => room,
    );
    await session.connect("wss://livekit.invalid", "token");

    const remoteTrack = { kind: Track.Kind.Video } as RemoteTrack;
    const remotePublication = {
      trackSid: "TR_remote",
      trackName: "movie-video",
    } as RemoteTrackPublication;
    const remoteParticipant = {
      identity: "guest-id",
      name: "Guest",
    } as RemoteParticipant;
    room.emit(
      RoomEvent.TrackSubscribed,
      remoteTrack,
      remotePublication,
      remoteParticipant,
    );

    const localVideoPublication = {
      trackName: "movie-video",
    } as LocalTrackPublication;
    const localAudioPublication = {
      trackName: "movie-audio",
    } as LocalTrackPublication;
    const publish = vi
      .spyOn(room.localParticipant, "publishTrack")
      .mockImplementation(async (track, options) => {
        const publication =
          track === videoTrack ? localVideoPublication : localAudioPublication;
        room.emit(
          RoomEvent.LocalTrackPublished,
          publication,
          room.localParticipant,
        );
        expect(options?.source).toBe(Track.Source.Unknown);
        return publication;
      });

    await session.publishMovie(videoTrack, audioTrack, { movieShare: true });

    expect(subscribed).toHaveBeenCalledWith({
      track: remoteTrack,
      publication: remotePublication,
      participant: remoteParticipant,
    });
    expect(publish).toHaveBeenCalledTimes(2);
    expect(published.mock.calls.map(([item]) => item.name)).toEqual([
      "movie-video",
      "movie-audio",
    ]);
    expect(session.connectionState).toBe("connected");
  });

  it("prevents duplicate movie publication in the same room", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    vi.spyOn(room, "disconnect").mockResolvedValue();
    const session = new LiveKitMediaSession({}, () => room);
    await session.connect("wss://livekit.invalid", "token");
    const firstVideo = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const firstAudio = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const nextVideo = {
      readyState: "live",
      stop: vi.fn(),
    } as unknown as MediaStreamTrack;
    const nextAudio = {
      readyState: "live",
      stop: vi.fn(),
    } as unknown as MediaStreamTrack;
    const publish = vi
      .spyOn(room.localParticipant, "publishTrack")
      .mockImplementation(async (track) => {
        return {
          trackName: track === firstVideo ? "movie-video" : "movie-audio",
          track,
        } as LocalTrackPublication;
      });

    await session.publishMovie(firstVideo, firstAudio, { movieShare: true });

    await expect(
      session.publishMovie(nextVideo, nextAudio, { movieShare: true }),
    ).rejects.toThrow("already published");
    expect(publish).toHaveBeenCalledTimes(2);
    expect(nextVideo.stop).toHaveBeenCalledOnce();
    expect(nextAudio.stop).toHaveBeenCalledOnce();
    await session.disconnect();
  });

  it("cleans up the room and published tracks when disconnected", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    const stopTrack = vi.fn();
    vi.spyOn(room, "disconnect").mockImplementation(async () => {
      stopTrack();
    });
    const session = new LiveKitMediaSession({}, () => room);
    await session.connect("wss://livekit.invalid", "token");
    room.emit(
      RoomEvent.LocalTrackPublished,
      {
        trackName: "movie-video",
        track: { stop: stopTrack },
      } as unknown as LocalTrackPublication,
      room.localParticipant,
    );

    await session.disconnect();

    expect(session.connectionState).toBe("disconnected");
    expect(stopTrack).toHaveBeenCalledOnce();
  });

  it("keeps track references while unpublishing removes SDK publications", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    vi.spyOn(room, "disconnect").mockResolvedValue();
    const session = new LiveKitMediaSession({}, () => room);
    await session.connect("wss://livekit.invalid", "token");
    const videoTrack = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const audioTrack = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    let videoPublished = true;
    let audioPublished = true;
    const videoPublication = Object.defineProperty(
      { trackName: "movie-video" },
      "track",
      { get: () => (videoPublished ? videoTrack : undefined) },
    ) as LocalTrackPublication;
    const audioPublication = Object.defineProperty(
      { trackName: "movie-audio" },
      "track",
      { get: () => (audioPublished ? audioTrack : undefined) },
    ) as LocalTrackPublication;

    vi.spyOn(room.localParticipant, "publishTrack").mockImplementation(
      async (track) =>
        track === videoTrack ? videoPublication : audioPublication,
    );
    vi.spyOn(room.localParticipant, "unpublishTrack").mockImplementation(
      async (track) => {
        if (track === videoTrack) {
          videoPublished = false;
          return videoPublication;
        }
        audioPublished = false;
        return audioPublication;
      },
    );
    await session.publishMovie(videoTrack, audioTrack, { movieShare: true });

    await session.unpublishMovie();

    expect(videoTrack.stop).toHaveBeenCalledOnce();
    expect(audioTrack.stop).toHaveBeenCalledOnce();
  });

  it("waits for pending movie publication before disconnecting the room", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    const disconnect = vi.spyOn(room, "disconnect").mockResolvedValue();
    const session = new LiveKitMediaSession({}, () => room);
    await session.connect("wss://livekit.invalid", "token");
    const videoTrack = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const audioTrack = {
      readyState: "live",
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaStreamTrack;
    const videoPublication = {
      trackName: "movie-video",
      track: videoTrack,
    } as unknown as LocalTrackPublication;
    const audioPublication = {
      trackName: "movie-audio",
      track: audioTrack,
    } as unknown as LocalTrackPublication;
    let resolveVideoPublication:
      ((publication: LocalTrackPublication) => void) | undefined;
    const publish = vi
      .spyOn(room.localParticipant, "publishTrack")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveVideoPublication = resolve;
          }),
      )
      .mockResolvedValueOnce(audioPublication);
    vi.spyOn(room.localParticipant, "unpublishTrack").mockResolvedValue(
      videoPublication,
    );

    const publishing = session.publishMovie(videoTrack, audioTrack, {
      movieShare: true,
    });
    await vi.waitFor(() => expect(publish).toHaveBeenCalledOnce());
    const disconnecting = session.disconnect();

    expect(disconnect).not.toHaveBeenCalled();
    resolveVideoPublication?.(videoPublication);
    await Promise.allSettled([publishing, disconnecting]);

    expect(publish).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(videoTrack.stop).toHaveBeenCalled();
    expect(session.connectionState).toBe("disconnected");
  });

  it("reports unavailable camera capture without disconnecting movie media", async () => {
    const room = new Room();
    vi.spyOn(room, "connect").mockResolvedValue();
    vi.spyOn(room, "disconnect").mockResolvedValue();
    const session = new LiveKitMediaSession({}, () => room);
    await session.connect("wss://livekit.invalid", "token");
    vi.stubGlobal("window", {
      isSecureContext: false,
      location: { hostname: "192.168.1.8" },
    });
    vi.stubGlobal("navigator", undefined);

    await expect(
      session.setCameraEnabled(true, {
        camera: true,
        microphone: true,
        movieShare: false,
        pushToTalk: false,
        playbackControl: false,
        seek: false,
        playbackRate: false,
        reactions: false,
        chat: false,
        screenShare: false,
      }),
    ).rejects.toThrow("HTTPS");
    expect(session.connectionState).toBe("connected");

    vi.unstubAllGlobals();
    await session.disconnect();
  });
});
