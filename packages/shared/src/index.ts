export type ParticipantRole = "HOST" | "CO_HOST" | "MEMBER";

export type PlaybackPermission = "host" | "all";

export type RoomStatus = "WAITING" | "PLAYING" | "PAUSED" | "ENDED";

export type ParticipantPermission = {
  camera: boolean;
  microphone: boolean;
  movieShare: boolean;
  pushToTalk: boolean;
  playbackControl: boolean;
  seek: boolean;
  playbackRate: boolean;
  reactions: boolean;
  chat: boolean;
  screenShare: boolean;
};

export type RoomSettings = {
  name: string;
  privacy: "private";
  participantLimit: 2 | 3 | 4 | 5 | 6;
  playbackPermission: PlaybackPermission;
};

export type RoomParticipant = {
  id: string;
  displayName: string;
  avatar: string;
  role: ParticipantRole;
  permissions: ParticipantPermission;
  isOnline: boolean;
  joinedAt: string;
};

export type PlaybackState = {
  status: "idle" | "playing" | "paused";
  positionMs: number;
  playbackRate: number;
  updatedAt: string;
  updatedBy: string | null;
  version: number;
};

export type PlaybackSnapshot = PlaybackState & {
  durationMs: number | null;
};

export type Room = {
  id: string;
  code: string;
  name: string;
  status: RoomStatus;
  hostParticipantId: string;
  participantLimit: 2 | 3 | 4 | 5 | 6;
  playbackPermission: PlaybackPermission;
  createdAt: string;
  expiresAt: string;
  playbackState: PlaybackState;
  participants: RoomParticipant[];
};

export type RoomCreationRequest = RoomSettings;

export type RoomJoinRequest = {
  displayName: string;
  avatar: string;
};

export type LiveKitTokenResponse = {
  url: string;
  token: string;
  expiresAt: string;
};

export type RoomEvent =
  | { type: "room.state"; room: Room }
  | { type: "participant.joined"; participant: RoomParticipant }
  | { type: "participant.left"; participantId: string }
  | { type: "participant.updated"; participant: RoomParticipant }
  | { type: "playback.updated"; playbackState: PlaybackState }
  | {
      type: "chat.message";
      id: string;
      participantId: string;
      text: string;
      createdAt: string;
    }
  | {
      type: "reaction.received";
      participantId: string;
      reaction: string;
      createdAt: string;
    }
  | { type: "room.ended" };

export type ErrorResponse = {
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
};
