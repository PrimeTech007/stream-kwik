import { expect, test, type Page } from "@playwright/test";

const roomCode = "J6QBE7P3B9";
const memberId = "654c31c2-9e90-4ce2-a029-67df5cc75bac";
const hostId = "fc0d59e7-bc13-41ca-9fb0-68c70d8a1f27";

const roomSession = {
  room: {
    id: "6cb4a7e8-17a2-4c40-a5d1-1bb261334a20",
    code: roomCode,
    name: "Movie night",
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
    participants: [
      {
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
      },
      {
        id: memberId,
        displayName: "Mobile guest",
        avatar: "film",
        role: "MEMBER",
        permissions: {
          camera: true,
          microphone: true,
          movieShare: false,
          pushToTalk: true,
          playbackControl: false,
          seek: false,
          playbackRate: false,
          reactions: true,
          chat: true,
          screenShare: false,
        },
        isOnline: true,
        joinedAt: "2026-12-10T07:01:00+00:00",
      },
    ],
  },
  participant: {
    id: memberId,
    displayName: "Mobile guest",
    avatar: "film",
    role: "MEMBER",
    permissions: {
      camera: true,
      microphone: true,
      movieShare: false,
      pushToTalk: true,
      playbackControl: false,
      seek: false,
      playbackRate: false,
      reactions: true,
      chat: true,
      screenShare: false,
    },
    isOnline: true,
    joinedAt: "2026-12-10T07:01:00+00:00",
  },
  sessionCredential: "test-guest-session",
};

const joinApiPattern = "**/api/v1/rooms/*/join";

async function openJoinPage(page: Page) {
  await page.goto(`/rooms/join?roomCode=${roomCode}`);
  await page.getByLabel("Your display name").fill("Mobile guest");
}

test("joins through FastAPI without native form navigation", async ({
  page,
}) => {
  let payload: unknown;
  const nativeJoinRequests: string[] = [];
  await page.route(joinApiPattern, async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({ status: 200, json: roomSession });
  });

  await openJoinPage(page);
  expect(await page.locator("form").count()).toBe(0);
  await expect(page.getByRole("button", { name: "Join room" })).toHaveAttribute(
    "type",
    "button",
  );
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/rooms/join") {
      nativeJoinRequests.push(`${request.method()} ${url.pathname}`);
    }
  });
  const joinRequest = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === `/api/v1/rooms/${roomCode}/join` &&
      request.method() === "POST",
  );
  await page.getByRole("button", { name: "Join room" }).click();

  const request = await joinRequest;
  expect(request.postDataJSON()).toEqual({
    displayName: "Mobile guest",
    avatar: "film",
  });
  expect(payload).toEqual(request.postDataJSON());
  expect(nativeJoinRequests).toEqual([]);
});

test("preserves input and displays an API error when joining fails", async ({
  page,
}) => {
  await page.route(joinApiPattern, (route) =>
    route.fulfill({
      status: 404,
      json: {
        error: {
          code: "room_not_found",
          message: "No active room was found with that code.",
        },
      },
    }),
  );
  await openJoinPage(page);
  await page.getByRole("button", { name: "Join room" }).click();

  await expect(page.locator("p[role='alert']")).toHaveText(
    "No active room was found with that code.",
  );
  await expect(page.getByLabel("Room code")).toHaveValue(roomCode);
  await expect(page.getByLabel("Your display name")).toHaveValue(
    "Mobile guest",
  );
});

test("navigates to the room after a successful join", async ({ page }) => {
  await page.route(joinApiPattern, (route) =>
    route.fulfill({ status: 200, json: roomSession }),
  );
  await openJoinPage(page);
  await page.getByRole("button", { name: "Join room" }).click();

  await expect(page).toHaveURL(
    new RegExp(`/room/${encodeURIComponent(roomCode)}$`),
  );
});

test("ignores duplicate submits while the join request is pending", async ({
  page,
}) => {
  let requestCount = 0;
  let releaseResponse: (() => void) | undefined;
  const responseGate = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  await page.route(joinApiPattern, async (route) => {
    requestCount += 1;
    await responseGate;
    await route.fulfill({ status: 200, json: roomSession });
  });
  await openJoinPage(page);
  const button = page.getByRole("button", { name: /Join(?:ing)? room/ });
  const requestStarted = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === `/api/v1/rooms/${roomCode}/join` &&
      request.method() === "POST",
  );
  await button.click();
  await requestStarted;
  await expect(
    page.getByRole("button", { name: "Joining room…" }),
  ).toBeDisabled();
  await button.evaluate((node) => {
    const joinButton = node as HTMLButtonElement;
    joinButton.disabled = false;
    joinButton.click();
  });

  expect(requestCount).toBe(1);
  releaseResponse?.();
  await expect(page).toHaveURL(
    new RegExp(`/room/${encodeURIComponent(roomCode)}$`),
  );
  expect(requestCount).toBe(1);
});
