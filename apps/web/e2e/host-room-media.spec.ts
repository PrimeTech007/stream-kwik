import { expect, test } from "@playwright/test";

const roomCode = "HST4ROOM56";
const hostId = "fc0d59e7-bc13-41ca-9fb0-68c70d8a1f27";
const host = {
  id: hostId,
  displayName: "Host",
  avatar: "film",
  role: "HOST",
  permissions: {
    camera: true,
    microphone: true,
    movieShare: true,
    pushToTalk: true,
    playbackControl: true,
    seek: true,
    playbackRate: true,
    reactions: true,
    chat: true,
    screenShare: true,
  },
  isOnline: true,
  joinedAt: "2026-12-10T07:00:00+00:00",
};
const room = {
  id: "6cb4a7e8-17a2-4c40-a5d1-1bb261334a20",
  code: roomCode,
  name: "Browser movie night",
  status: "WAITING",
  hostParticipantId: hostId,
  participantLimit: 6,
  playbackPermission: "host",
  createdAt: "2026-12-10T07:00:00+00:00",
  expiresAt: "2026-12-10T13:00:00+00:00",
  playbackState: {
    status: "idle",
    positionMs: 0,
    playbackRate: 1,
    updatedAt: "2026-12-10T07:00:00+00:00",
    updatedBy: null,
    version: 0,
  },
  participants: [host],
};
const sessionResponse = {
  room,
  participant: host,
  sessionCredential: "test-host-session",
};

test("creates a website room and shows host controls without auto-publishing", async ({
  page,
}) => {
  await page.route("**/api/v1/rooms", async (route) => {
    expect(route.request().method()).toBe("POST");
    await route.fulfill({ status: 201, json: sessionResponse });
  });
  await page.route(`**/api/v1/rooms/${roomCode}`, (route) =>
    route.fulfill({ status: 200, json: { room } }),
  );
  await page.route(`**/api/v1/rooms/${roomCode}/websocket-ticket`, (route) =>
    route.fulfill({ status: 200, json: { ticket: "single-use-test-ticket" } }),
  );
  await page.route(`**/api/v1/rooms/${roomCode}/livekit-token`, (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          code: "livekit_unavailable",
          message: "LiveKit is not configured in this browser test.",
        },
      },
    }),
  );

  await page.goto("/rooms/create");
  await page.getByLabel("Room name").fill("Browser movie night");
  await page.getByRole("button", { name: "Create room" }).click();

  await expect(page).toHaveURL(new RegExp(`/room/${roomCode}$`));
  await expect(
    page.getByRole("region", { name: "Host media controls" }),
  ).toBeVisible();
  await expect(page.getByLabel("Choose local video")).toBeVisible();
  await page.locator("#host-movie-file").setInputFiles({
    name: "local-test.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("not-an-encoded-movie"),
  });
  await expect(
    page.getByText("Selected locally: local-test.mp4"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start streaming" }),
  ).toBeDisabled();
  await expect(page.getByText("Movie tracks: not publishing")).toBeVisible();
});
