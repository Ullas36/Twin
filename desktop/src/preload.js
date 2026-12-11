const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("twinDesktop", {
  plan: task => ipcRenderer.invoke("plan", task),
  setWorkList: list => ipcRenderer.send("work-list", list),
  onFocus: cb => ipcRenderer.on("focus", (_e, s) => cb(s)),
});
