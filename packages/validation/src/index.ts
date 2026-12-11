import { z } from "zod";
import type {
  ParticipantPermission,
  LiveKitTokenResponse,
  PlaybackState,
  Room,
  RoomEvent,
  RoomParticipant,
  RoomJoinRequest,
  RoomSettings,
  ErrorResponse,
} from "@stream-kwik/shared";

const defaultRoomSettings: RoomSettings = {
  name: "",
  privacy: "private",
  participantLimit: 6,
  playbackPermission: "host",
};

const participantLimitSchema = z.union([
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal("2").transform(() => 2),
  z.literal("3").transform(() => 3),
  z.literal("4").transform(() => 4),
  z.literal("5").transform(() => 5),
  z.literal("6").transform(() => 6),
]);

export const participantPermissionSchema: z.ZodType<ParticipantPermission> =
  z.object({
    camera: z.boolean(),
    microphone: z.boolean(),
    movieShare: z.boolean(),
    pushToTalk: z.boolean(),
    playbackControl: z.boolean(),
    seek: z.boolean(),
    playbackRate: z.boolean(),
    reactions: z.boolean(),
    chat: z.boolean(),
    screenShare: z.boolean(),
  });

export const playbackStateSchema: z.ZodType<PlaybackState> = z.object({
  status: z.enum(["idle", "playing", "paused"]),
  positionMs: z.number().int().nonnegative(),
  playbackRate: z.number().min(0.25).max(4),
  updatedAt: z.iso.datetime({ offset: true }),
  updatedBy: z.string().nullable(),
  version: z.number().int().nonnegative(),
});

export const roomParticipantSchema: z.ZodType<RoomParticipant> = z.object({
  id: z.string().uuid(),
  displayName: z.string(),
  avatar: z.string(),
  role: z.enum(["HOST", "CO_HOST", "MEMBER"]),
  permissions: participantPermissionSchema,
  isOnline: z.boolean(),
  joinedAt: z.iso.datetime({ offset: true }),
});

export const roomSchema: z.ZodType<Room> = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  status: z.enum(["WAITING", "PLAYING", "PAUSED", "ENDED"]),
  hostParticipantId: z.string().uuid(),
  participantLimit: z.union([
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
  ]),
  playbackPermission: z.enum(["host", "all"]),
  createdAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),
  playbackState: playbackStateSchema,
  participants: z.array(roomParticipantSchema),
});

export const roomEventSchema: z.ZodType<RoomEvent> = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("room.state"), room: roomSchema }),
    z.object({
      type: z.literal("participant.joined"),
      participant: roomParticipantSchema,
    }),
    z.object({
      type: z.literal("participant.left"),
      participantId: z.string().uuid(),
    }),
    z.object({
      type: z.literal("participant.updated"),
      participant: roomParticipantSchema,
    }),
    z.object({
      type: z.literal("playback.updated"),
      playbackState: playbackStateSchema,
    }),
    z.object({
      type: z.literal("chat.message"),
      id: z.string().uuid(),
      participantId: z.string().uuid(),
      text: z.string(),
      createdAt: z.iso.datetime({ offset: true }),
    }),
    z.object({
      type: z.literal("reaction.received"),
      participantId: z.string().uuid(),
      reaction: z.string(),
      createdAt: z.iso.datetime({ offset: true }),
    }),
    z.object({ type: z.literal("room.ended") }),
  ],
);

export const roomSessionResponseSchema = z.object({
  room: roomSchema,
  participant: roomParticipantSchema,
  sessionCredential: z.string().nullable().optional(),
});

export const roomResponseSchema = z.object({ room: roomSchema });
export const participantsResponseSchema = z.object({
  participants: z.array(roomParticipantSchema),
});

export const liveKitTokenResponseSchema: z.ZodType<LiveKitTokenResponse> =
  z.object({
    url: z.string().url(),
    token: z.string().min(1),
    expiresAt: z.iso.datetime({ offset: true }),
  });

export const errorResponseSchema: z.ZodType<ErrorResponse> = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .array(z.object({ field: z.string(), message: z.string() }))
      .optional(),
  }),
});

export const roomCreationRequestSchema = z.object({
  name: z.string().trim().min(1).max(48),
  privacy: z
    .literal(defaultRoomSettings.privacy)
    .default(defaultRoomSettings.privacy),
  participantLimit: participantLimitSchema.default(
    defaultRoomSettings.participantLimit,
  ),
  playbackPermission: z
    .enum(["host", "all"])
    .default(defaultRoomSettings.playbackPermission),
});

const roomJoinDisplayNameSchema = z.string().trim().min(1).max(32);
const roomJoinAvatarSchema = z.string().trim().min(1).max(32).default("film");

export const roomJoinRequestSchema: z.ZodType<RoomJoinRequest> = z.object({
  displayName: roomJoinDisplayNameSchema,
  avatar: roomJoinAvatarSchema,
});

export const createRoomSchema = roomCreationRequestSchema;
export const joinRoomFormSchema = z.object({
  roomCode: z
    .string()
    .trim()
    .min(4)
    .max(16)
    .transform((value) => value.toUpperCase()),
  displayName: roomJoinDisplayNameSchema,
  avatar: roomJoinAvatarSchema,
});
export const joinRoomSchema = joinRoomFormSchema;

export const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export const signupSchema = credentialsSchema;
export const loginSchema = credentialsSchema;

export type CreateRoomInput = z.input<typeof roomCreationRequestSchema>;
export type CreateRoomSettings = z.output<typeof roomCreationRequestSchema>;
export type JoinRoomInput = z.input<typeof joinRoomFormSchema>;
export type CredentialsInput = z.infer<typeof credentialsSchema>;
