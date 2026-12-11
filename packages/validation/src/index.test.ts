import { describe, expect, it } from "vitest";
import {
  createRoomSchema,
  joinRoomSchema,
  loginSchema,
  signupSchema,
  roomEventSchema,
} from "./index";

describe("room validation", () => {
  it("trims room names and applies private-room defaults", () => {
    expect(createRoomSchema.parse({ name: "  Movie night  " })).toEqual({
      name: "Movie night",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    });
  });

  it("rejects a participant limit above the product maximum", () => {
    expect(() =>
      createRoomSchema.parse({ name: "Movie night", participantLimit: 7 }),
    ).toThrow();
  });

  it("normalizes radio input to the numeric participant limit", () => {
    expect(
      createRoomSchema.parse({
        name: "Movie night",
        participantLimit: "2",
      }).participantLimit,
    ).toBe(2);
  });

  it("normalizes room codes and trims display names", () => {
    expect(
      joinRoomSchema.parse({ roomCode: " abcd12 ", displayName: "  Alex  " }),
    ).toEqual({ roomCode: "ABCD12", displayName: "Alex", avatar: "film" });
  });

  it("requires a valid email and an eight-character password", () => {
    expect(() =>
      loginSchema.parse({ email: "not-an-email", password: "short" }),
    ).toThrow();
    expect(
      signupSchema.parse({
        email: "alex@example.com",
        password: "movie-night",
      }),
    ).toEqual({ email: "alex@example.com", password: "movie-night" });
  });
});


describe("room social event validation", () => {
  it("accepts backend UTC timestamps with explicit offsets", () => {
    const timestamp = "2026-12-11T10:30:00+00:00";
    expect(
      roomEventSchema.parse({
        type: "chat.message",
        id: "f27d86ce-98e0-44d0-9cc2-6e5e6c1c8e22",
        participantId: "9a9e3b15-0d20-4fb1-a6b9-f44e95b36e8c",
        text: "Movie night!",
        createdAt: timestamp,
      }).type,
    ).toBe("chat.message");
    expect(
      roomEventSchema.parse({
        type: "reaction.received",
        participantId: "9a9e3b15-0d20-4fb1-a6b9-f44e95b36e8c",
        reaction: "🔥",
        createdAt: timestamp,
      }).type,
    ).toBe("reaction.received");
  });
});
