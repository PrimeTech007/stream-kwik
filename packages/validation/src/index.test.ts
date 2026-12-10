import { describe, expect, it } from "vitest";
import {
  createRoomSchema,
  joinRoomSchema,
  loginSchema,
  signupSchema,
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
