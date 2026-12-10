import {
  Room,
  RoomEvent,
  Track,
  ConnectionState,
  type LocalTrackPublication,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import type { ParticipantPermission } from "@stream-kwik/shared";

export type MediaConnectionState =
  "disconnected" | "connecting" | "connected" | "reconnecting";

export type SubscribedTrack = {
  participant: RemoteParticipant;
  publication: RemoteTrackPublication;
  track: RemoteTrack;
};

export type PublishedTrack = {
  publication: LocalTrackPublication;
  name: string;
};

export type MediaSessionEvents = {
  onConnectionState?: (state: MediaConnectionState) => void;
  onTrackSubscribed?: (track: SubscribedTrack) => void;
  onTrackUnsubscribed?: (track: SubscribedTrack) => void;
  onTrackSubscriptionFailed?: (
    trackSid: string,
    participant: RemoteParticipant,
  ) => void;
  onTrackPublished?: (track: PublishedTrack) => void;
  onTrackUnpublished?: (publication: LocalTrackPublication) => void;
  onParticipantChanged?: (
    participant: RemoteParticipant,
    joined: boolean,
  ) => void;
  onAudioPlaybackChanged?: (canPlay: boolean) => void;
  onError?: (error: Error) => void;
};

export function assertMoviePublishingAllowed(
  permissions: Pick<ParticipantPermission, "movieShare">,
) {
  if (!permissions.movieShare) {
    throw new Error(
      "This participant is not permitted to publish movie media.",
    );
  }
}

export function captureMovieTracks(video: HTMLVideoElement): {
  stream: MediaStream;
  videoTrack: MediaStreamTrack;
  audioTrack: MediaStreamTrack;
} {
  const captureElement = video as HTMLVideoElement & {
    captureStream?: () => MediaStream;
    mozCaptureStream?: () => MediaStream;
  };
  const capture =
    captureElement.captureStream ?? captureElement.mozCaptureStream;
  if (!capture) {
    throw new Error(
      "This Chromium runtime does not support video captureStream(). Movie sharing is unavailable.",
    );
  }

  const stream = capture.call(video);
  const videoTrack = stream
    .getVideoTracks()
    .find((track) => track.readyState === "live");
  const audioTrack = stream
    .getAudioTracks()
    .find((track) => track.readyState === "live");
  if (!videoTrack || !audioTrack) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(
      "The selected file must provide live video and audio tracks. Nothing was published.",
    );
  }
  return { stream, videoTrack, audioTrack };
}

function mapConnectionState(state: ConnectionState): MediaConnectionState {
  switch (state) {
    case ConnectionState.Connecting:
      return "connecting";
    case ConnectionState.Connected:
      return "connected";
    case ConnectionState.Reconnecting:
      return "reconnecting";
    case ConnectionState.SignalReconnecting:
      return "reconnecting";
    case ConnectionState.Disconnected:
      return "disconnected";
  }
}

function assertMediaCaptureAvailable() {
  const location = typeof window === "undefined" ? null : window.location;
  const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
  if (
    location &&
    !window.isSecureContext &&
    !loopbackHosts.has(location.hostname)
  ) {
    throw new Error(
      "Camera and microphone require HTTPS on this network origin. Use a secure URL or localhost.",
    );
  }
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== "function"
  ) {
    throw new Error(
      "This browser does not expose mediaDevices.getUserMedia for camera and microphone access.",
    );
  }
}

export class LiveKitMediaSession {
  private room: Room | null = null;
  private state: MediaConnectionState = "disconnected";
  private events: MediaSessionEvents;
  private readonly roomFactory: () => Room;
  private readonly published = new Map<string, LocalTrackPublication>();
  private readonly pendingLocalOperations = new Set<Promise<unknown>>();
  private localOperationQueue: Promise<void> = Promise.resolve();
  private connectionPromise: Promise<void> | null = null;
  private disconnectPromise: Promise<void> | null = null;
  private movieUnpublishPromise: Promise<void> | null = null;
  private readonly movieEndedHandlers = new Map<
    MediaStreamTrack,
    EventListener
  >();
  private connectionEstablished = false;

  constructor(
    events: MediaSessionEvents = {},
    roomFactory: () => Room = () => new Room(),
  ) {
    this.events = events;
    this.roomFactory = roomFactory;
  }

  setEvents(events: MediaSessionEvents) {
    this.events = events;
  }

  get connectionState() {
    return this.state;
  }

  get remoteParticipants() {
    return this.room ? [...this.room.remoteParticipants.values()] : [];
  }

  get localIdentity() {
    return this.room?.localParticipant.identity ?? null;
  }

  get canPlaybackAudio() {
    return this.room?.canPlaybackAudio ?? false;
  }

  async connect(url: string, token: string) {
    if (this.disconnectPromise) await this.disconnectPromise;
    if (this.room) await this.disconnect();
    const room = this.roomFactory();
    this.room = room;
    this.connectionEstablished = false;
    this.setState("connecting");
    const isCurrentRoom = () => this.room === room;

    room
      .on(RoomEvent.ConnectionStateChanged, (state) => {
        if (!isCurrentRoom()) return;
        this.setState(
          state === ConnectionState.Connected && !this.connectionEstablished
            ? "connecting"
            : mapConnectionState(state),
        );
      })
      .on(RoomEvent.Reconnecting, () => {
        if (isCurrentRoom()) this.setState("reconnecting");
      })
      .on(RoomEvent.SignalReconnecting, () => {
        if (isCurrentRoom()) this.setState("reconnecting");
      })
      .on(RoomEvent.Reconnected, () => {
        if (!isCurrentRoom()) return;
        this.setState(this.connectionEstablished ? "connected" : "connecting");
      })
      .on(RoomEvent.Disconnected, () => {
        if (isCurrentRoom()) this.setState("disconnected");
      })
      .on(
        RoomEvent.TrackSubscribed,
        (track, publication, participant) =>
          isCurrentRoom() &&
          this.events.onTrackSubscribed?.({ track, publication, participant }),
      )
      .on(
        RoomEvent.TrackUnsubscribed,
        (track, publication, participant) =>
          isCurrentRoom() &&
          this.events.onTrackUnsubscribed?.({
            track,
            publication,
            participant,
          }),
      )
      .on(
        RoomEvent.TrackSubscriptionFailed,
        (trackSid, participant) =>
          isCurrentRoom() &&
          this.events.onTrackSubscriptionFailed?.(trackSid, participant),
      )
      .on(
        RoomEvent.ParticipantConnected,
        (participant) =>
          isCurrentRoom() &&
          this.events.onParticipantChanged?.(participant, true),
      )
      .on(
        RoomEvent.ParticipantDisconnected,
        (participant) =>
          isCurrentRoom() &&
          this.events.onParticipantChanged?.(participant, false),
      )
      .on(RoomEvent.LocalTrackPublished, (publication) => {
        if (!isCurrentRoom()) return;
        const name = publication.trackName;
        this.published.set(name, publication);
        this.events.onTrackPublished?.({ publication, name });
      })
      .on(RoomEvent.LocalTrackUnpublished, (publication) => {
        if (!isCurrentRoom()) return;
        for (const [name, current] of this.published) {
          if (current === publication) this.published.delete(name);
        }
        this.events.onTrackUnpublished?.(publication);
      })
      .on(
        RoomEvent.AudioPlaybackStatusChanged,
        (canPlay) =>
          isCurrentRoom() && this.events.onAudioPlaybackChanged?.(canPlay),
      )
      .on(
        RoomEvent.MediaDevicesError,
        (error) =>
          isCurrentRoom() &&
          this.events.onError?.(
            error instanceof Error ? error : new Error(String(error)),
          ),
      );

    const connection = room.connect(url, token);
    this.connectionPromise = connection;
    try {
      await connection;
      if (!isCurrentRoom()) return;
      this.connectionEstablished = true;
      this.setState("connected");
    } catch (error) {
      if (isCurrentRoom()) {
        this.events.onError?.(
          error instanceof Error
            ? error
            : new Error("LiveKit connection failed."),
        );
        await this.disconnect();
      }
      throw error;
    } finally {
      if (this.connectionPromise === connection) {
        this.connectionPromise = null;
      }
    }
  }

  async publishMovie(
    videoTrack: MediaStreamTrack,
    audioTrack: MediaStreamTrack,
    permissions: Pick<ParticipantPermission, "movieShare">,
  ) {
    assertMoviePublishingAllowed(permissions);
    const room = this.requireConnectedRoom();
    await this.runLocalOperation(room, async () => {
      if (
        videoTrack.readyState !== "live" ||
        audioTrack.readyState !== "live"
      ) {
        throw new Error("Movie video and audio tracks must both be live.");
      }
      if (
        this.published.has("movie-video") ||
        this.published.has("movie-audio")
      ) {
        throw new Error("Movie tracks are already published in this room.");
      }

      let videoPublication: LocalTrackPublication | undefined;
      let audioPublication: LocalTrackPublication | undefined;
      try {
        videoPublication = await room.localParticipant.publishTrack(
          videoTrack,
          {
            name: "movie-video",
            source: Track.Source.Unknown,
          },
        );
        if (this.room !== room) {
          throw new Error("The room disconnected during movie publication.");
        }
        this.published.set("movie-video", videoPublication);

        audioPublication = await room.localParticipant.publishTrack(
          audioTrack,
          {
            name: "movie-audio",
            source: Track.Source.Unknown,
          },
        );
        if (
          this.room !== room ||
          videoTrack.readyState !== "live" ||
          audioTrack.readyState !== "live"
        ) {
          throw new Error(
            "The room or a movie capture track ended during publication.",
          );
        }
        this.published.set("movie-audio", audioPublication);
        this.attachMovieEndedHandler(videoTrack);
        this.attachMovieEndedHandler(audioTrack);
      } catch (error) {
        this.removeMovieEndedHandlers([videoTrack, audioTrack]);
        this.published.delete("movie-video");
        this.published.delete("movie-audio");
        const cleanupErrors: Error[] = [];
        for (const [publication, sourceTrack] of [
          [audioPublication, audioTrack],
          [videoPublication, videoTrack],
        ] as const) {
          if (!publication?.track) continue;
          try {
            await room.localParticipant.unpublishTrack(
              publication.track,
              false,
            );
          } catch (cleanupError) {
            cleanupErrors.push(
              cleanupError instanceof Error
                ? cleanupError
                : new Error(String(cleanupError)),
            );
          } finally {
            sourceTrack.stop();
          }
        }
        if (!audioPublication) audioTrack.stop();
        if (!videoPublication) videoTrack.stop();
        for (const cleanupError of cleanupErrors) {
          this.events.onError?.(cleanupError);
        }
        throw error;
      }
    }).catch((error: unknown) => {
      videoTrack.stop();
      audioTrack.stop();
      throw error;
    });
  }

  unpublishMovie(): Promise<void> {
    if (this.movieUnpublishPromise) return this.movieUnpublishPromise;
    const room = this.room;
    if (!room) return Promise.resolve();

    const operation = this.runLocalOperation(room, async () => {
      this.removeMovieEndedHandlers();
      const cleanupErrors: Error[] = [];
      for (const name of ["movie-video", "movie-audio"]) {
        const publication = this.published.get(name);
        const track = publication?.track;
        if (track) {
          try {
            await room.localParticipant.unpublishTrack(track, false);
          } catch (error) {
            cleanupErrors.push(
              error instanceof Error ? error : new Error(String(error)),
            );
          } finally {
            track.stop();
          }
        }
        this.published.delete(name);
      }
      if (cleanupErrors.length) {
        for (const error of cleanupErrors) this.events.onError?.(error);
        throw cleanupErrors[0];
      }
    });
    this.movieUnpublishPromise = operation.finally(() => {
      this.movieUnpublishPromise = null;
    });
    return this.movieUnpublishPromise;
  }

  async setCameraEnabled(enabled: boolean, permissions: ParticipantPermission) {
    if (enabled && !permissions.camera) {
      throw new Error(
        "Camera publishing is not permitted for this participant.",
      );
    }
    if (enabled) assertMediaCaptureAvailable();
    const room = this.requireConnectedRoom();
    await this.runLocalOperation(room, async () => {
      await room.localParticipant.setCameraEnabled(enabled);
    });
  }

  async setMicrophoneEnabled(
    enabled: boolean,
    permissions: ParticipantPermission,
  ) {
    if (enabled && !permissions.microphone) {
      throw new Error(
        "Microphone publishing is not permitted for this participant.",
      );
    }
    if (enabled) assertMediaCaptureAvailable();
    const room = this.requireConnectedRoom();
    await this.runLocalOperation(room, async () => {
      await room.localParticipant.setMicrophoneEnabled(enabled);
    });
  }

  async startAudio() {
    const room = this.requireConnectedRoom();
    await room.startAudio();
  }

  disconnect(): Promise<void> {
    if (this.disconnectPromise) return this.disconnectPromise;
    const room = this.room;
    if (!room) {
      this.setState("disconnected");
      return Promise.resolve();
    }
    this.room = null;
    const connection = this.connectionPromise;
    const pendingOperations = [...this.pendingLocalOperations];
    this.disconnectPromise = Promise.resolve()
      .then(async () => {
        if (connection) await connection.catch(() => {});
        await Promise.allSettled(pendingOperations);
        await room.disconnect();
      })
      .finally(() => {
        room.removeAllListeners();
        this.removeMovieEndedHandlers();
        this.movieUnpublishPromise = null;
        this.published.clear();
        this.connectionEstablished = false;
        this.setState("disconnected");
        this.disconnectPromise = null;
      });
    return this.disconnectPromise;
  }

  private attachMovieEndedHandler(track: MediaStreamTrack) {
    const handleEnded: EventListener = () => {
      if (
        this.room === null ||
        (!this.published.has("movie-video") &&
          !this.published.has("movie-audio"))
      ) {
        return;
      }
      this.events.onError?.(
        new Error("A movie capture track ended. Movie publishing has stopped."),
      );
      void this.unpublishMovie().catch((error: unknown) => {
        this.events.onError?.(
          error instanceof Error
            ? error
            : new Error("Could not stop movie publishing."),
        );
      });
    };
    this.movieEndedHandlers.set(track, handleEnded);
    track.addEventListener("ended", handleEnded, { once: true });
  }

  private removeMovieEndedHandlers(
    tracks = [...this.movieEndedHandlers.keys()],
  ) {
    for (const track of tracks) {
      const handler = this.movieEndedHandlers.get(track);
      if (!handler) continue;
      track.removeEventListener("ended", handler);
      this.movieEndedHandlers.delete(track);
    }
  }

  private runLocalOperation<T>(
    room: Room,
    operation: () => Promise<T>,
  ): Promise<T> {
    const pending = this.localOperationQueue.then(async () => {
      if (this.room !== room || this.state !== "connected") {
        throw new Error("Connect to the LiveKit room before using media.");
      }
      return operation();
    });
    this.localOperationQueue = pending.then(
      () => undefined,
      () => undefined,
    );
    this.pendingLocalOperations.add(pending);
    void pending.then(
      () => this.pendingLocalOperations.delete(pending),
      () => this.pendingLocalOperations.delete(pending),
    );
    return pending;
  }

  private requireConnectedRoom() {
    if (!this.room || this.state !== "connected") {
      throw new Error("Connect to the LiveKit room before using media.");
    }
    return this.room;
  }

  private setState(state: MediaConnectionState) {
    this.state = state;
    this.events.onConnectionState?.(state);
  }
}

export { Track };
