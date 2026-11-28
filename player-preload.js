const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("playerControls", {
  command: action => ipcRenderer.invoke("player:control", action),
});
