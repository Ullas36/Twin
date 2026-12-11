const { app, BrowserWindow, ipcMain, Notification } = require("electron");
const path = require("path");
const { plan } = require("./planner");
const { createWatcher } = require("./watcher");

let win, workList = ["Code", "Terminal", "GitHub", "Jira", "Docs", "Overleaf", "Zotero", "Physics Wallah"];

async function activeWindow() {
  const { activeWindow } = await import("get-windows"); // ESM-only package
  return activeWindow();
}

app.whenReady().then(() => {
  win = new BrowserWindow({ width: 420, height: 720, alwaysOnTop: true, title: "Twin",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false } });
  win.loadFile(path.join(__dirname, "index.html"));

  ipcMain.handle("plan", (_e, task) => plan(task));
  ipcMain.on("work-list", (_e, list) => { if (Array.isArray(list)) workList = list.map(String); });

  const watcher = createWatcher({
    getWindow: activeWindow, workList: () => workList,
    onChange: s => {
      win?.webContents.send("focus", s);
      if (s.state === "nudge" && !win?.isFocused()) new Notification({ title: "Twin", body: "Want to save your place?", silent: true }).show();
    },
  });
  watcher.start();
});
app.on("window-all-closed", () => app.quit());
