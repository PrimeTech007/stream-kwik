const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  protocol,
  session,
} = require("electron");
const { createReadStream } = require("node:fs");
const fs = require("node:fs/promises");
const path = require("node:path");
const { Readable } = require("node:stream");
const { randomUUID } = require("node:crypto");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "streamkwik",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

const rendererDirectory = path.join(__dirname, "..", "dist");
const selectedMedia = new Map();
let mainWindow;

function isTrustedRenderer(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "streamkwik:" && parsed.host === "app";
  } catch {
    return false;
  }
}

function assertTrustedSender(event) {
  if (
    !mainWindow ||
    event.sender !== mainWindow.webContents ||
    event.senderFrame !== event.sender.mainFrame ||
    !isTrustedRenderer(event.senderFrame.url)
  ) {
    throw new Error("Untrusted IPC sender.");
  }
}

function contentType(filePath) {
  switch (path.extname(filePath).toLowerCase()) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
    case ".mjs":
      return "text/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".woff2":
      return "font/woff2";
    default:
      return "application/octet-stream";
  }
}

function mediaResponse(request, filePath) {
  return fs.stat(filePath).then((info) => {
    const range = request.headers.get("range");
    const headers = {
      "Accept-Ranges": "bytes",
      "Content-Type": `video/${path.extname(filePath).slice(1).toLowerCase()}`,
      "Access-Control-Allow-Origin": "streamkwik://app",
    };

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${info.size}` },
        });
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2]
        ? Math.min(Number(match[2]), info.size - 1)
        : info.size - 1;
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start > end ||
        start >= info.size
      ) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${info.size}` },
        });
      }
      const stream = createReadStream(filePath, { start, end });
      return new Response(Readable.toWeb(stream), {
        status: 206,
        headers: {
          ...headers,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${info.size}`,
        },
      });
    }

    const stream = createReadStream(filePath);
    return new Response(Readable.toWeb(stream), {
      headers: { ...headers, "Content-Length": String(info.size) },
    });
  });
}

async function handleAppRequest(request) {
  const url = new URL(request.url);
  if (url.protocol !== "streamkwik:" || url.host !== "app") {
    return new Response("Not found", { status: 404 });
  }

  if (url.pathname.startsWith("/media/")) {
    const id = url.pathname.slice("/media/".length);
    const filePath = selectedMedia.get(id);
    if (!filePath) return new Response("Not found", { status: 404 });
    try {
      return await mediaResponse(request, filePath);
    } catch {
      return new Response("Media file is unavailable", { status: 404 });
    }
  }

  const requestedPath =
    url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = path.resolve(rendererDirectory, `.${requestedPath}`);
  if (!filePath.startsWith(`${rendererDirectory}${path.sep}`)) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const contents = await fs.readFile(filePath);
    return new Response(contents, {
      headers: {
        "Content-Type": contentType(filePath),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

async function registerMediaHandlers() {
  protocol.handle("streamkwik", handleAppRequest);

  ipcMain.handle("media:select-video", async (event) => {
    assertTrustedSender(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Select a local video",
      properties: ["openFile"],
      filters: [
        {
          name: "Video files",
          extensions: ["mp4", "m4v", "mov", "webm", "mkv", "ogv", "avi"],
        },
      ],
    });
    if (result.canceled || !result.filePaths[0]) return null;

    const filePath = result.filePaths[0];
    const info = await fs.stat(filePath);
    const id = randomUUID();
    selectedMedia.set(id, filePath);
    return {
      id,
      name: path.basename(filePath),
      size: info.size,
      url: `streamkwik://app/media/${id}`,
    };
  });

  ipcMain.handle("media:release-video", (event, id) => {
    assertTrustedSender(event);
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
      throw new Error("Invalid media reference.");
    }
    selectedMedia.delete(id);
  });
}

function configureMediaPermissions() {
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const mediaTypes = details?.mediaTypes;
      const validMediaRequest =
        permission === "media" &&
        Array.isArray(mediaTypes) &&
        mediaTypes.length > 0 &&
        mediaTypes.every((type) => type === "audio" || type === "video");
      callback(validMediaRequest && isTrustedRenderer(webContents.getURL()));
    },
  );
  session.defaultSession.setPermissionCheckHandler(
    (webContents, permission, origin) =>
      permission === "media" &&
      Boolean(webContents) &&
      isTrustedRenderer(webContents.getURL()) &&
      origin === "streamkwik://app",
  );
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 650,
    backgroundColor: "#111318",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedRenderer(url)) event.preventDefault();
  });
  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });
  mainWindow.on("closed", () => {
    selectedMedia.clear();
    mainWindow = null;
  });

  void mainWindow.loadURL("streamkwik://app/index.html");
}

app.whenReady().then(async () => {
  configureMediaPermissions();
  await registerMediaHandlers();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
