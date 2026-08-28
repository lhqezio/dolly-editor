import { app, BrowserWindow, ipcMain } from "electron";
import { autoUpdater } from "electron-updater";
import { CHANNELS } from "../shared/ipc-contract";

export type UpdaterStatus =
  | { state: "checking" }
  | { state: "available"; version: string }
  | { state: "none" }
  | { state: "downloading"; percent: number }
  | { state: "downloaded"; version: string }
  | { state: "error"; message: string };

let lastStatus: UpdaterStatus | null = null;

function broadcast(status: UpdaterStatus): void {
  lastStatus = status;
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(CHANNELS.updaterStatus, status);
    }
  }
}

function runCheckWhenLoaded(win: BrowserWindow, run: () => void): void {
  if (win.webContents.isLoading()) {
    win.webContents.once("did-finish-load", run);
  } else {
    run();
  }
}

function configuredFeedUrl(): string | null {
  if (process.env.DOLLY_ENABLE_AUTO_UPDATE !== "1") return null;
  const raw = process.env.DOLLY_UPDATE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

// Updates are intentionally opt-in until Dolly owns a signed release feed.
export function initAutoUpdater(): void {
  if (!app.isPackaged) return;
  const feedUrl = configuredFeedUrl();
  if (!feedUrl) return;

  autoUpdater.setFeedURL({ provider: "generic", url: feedUrl });

  // Notify → (user-consented) download → install on quit. The download is not
  // automatic; the renderer triggers it after telling the user an update
  // exists. The downloaded update installs on the next quit, which runs the
  // unsaved-changes guard first, so installing never bypasses the save prompt.
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  // Pre-1.0 testing: every build is a prerelease (1.0.0-alpha.N), so allow the
  // updater to offer newer prereleases on the latest channel.
  autoUpdater.allowPrerelease = true;

  // Renderer-driven actions: start the download on user consent, and "install"
  // by quitting through the normal (guarded) path so the save prompt still runs.
  ipcMain.handle(CHANNELS.updaterDownload, async () => {
    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      broadcast({
        state: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
  ipcMain.handle(CHANNELS.updaterInstall, () => {
    app.quit();
  });

  autoUpdater.on("checking-for-update", () => broadcast({ state: "checking" }));
  autoUpdater.on("update-available", (info) =>
    broadcast({ state: "available", version: info.version }),
  );
  autoUpdater.on("update-not-available", () => broadcast({ state: "none" }));
  autoUpdater.on("download-progress", (progress) =>
    broadcast({ state: "downloading", percent: Math.round(progress.percent) }),
  );
  autoUpdater.on("update-downloaded", (info) =>
    broadcast({ state: "downloaded", version: info.version }),
  );
  autoUpdater.on("error", (error) =>
    broadcast({
      state: "error",
      message: error instanceof Error ? error.message : String(error),
    }),
  );

  // Replay the latest status to any window once it has loaded, so a
  // late-mounting renderer still learns about an already-downloaded update.
  app.on("browser-window-created", (_event, win) => {
    win.webContents.once("did-finish-load", () => {
      if (lastStatus && !win.isDestroyed()) {
        win.webContents.send(CHANNELS.updaterStatus, lastStatus);
      }
    });
  });

  // Defer the first check until a renderer has loaded so its status listener is
  // registered before events fire. checkForUpdates rejects on unsupported
  // targets (unsigned macOS, a .deb install) — surface it but never crash.
  const check = () =>
    autoUpdater.checkForUpdates().catch((error) => {
      console.error("[updater] check failed:", error);
    });
  const [firstWindow] = BrowserWindow.getAllWindows();
  if (firstWindow) {
    runCheckWhenLoaded(firstWindow, check);
  } else {
    app.once("browser-window-created", (_event, win) =>
      runCheckWhenLoaded(win, check),
    );
  }
}
