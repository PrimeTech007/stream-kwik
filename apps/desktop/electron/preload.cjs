const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("streamKwikDesktop", {
  selectVideoFile: () => ipcRenderer.invoke("media:select-video"),
  releaseVideoFile: (id) => ipcRenderer.invoke("media:release-video", id),
});
