import type { Session } from "electron";

const REMOTE_REQUEST_PATTERNS = [
  "http://*/*",
  "https://*/*",
  "ws://*/*",
  "wss://*/*",
];

export function remoteServicesEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.DOLLY_ENABLE_REMOTE_SERVICES === "1";
}

export function assertRemoteServicesEnabled(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!remoteServicesEnabled(env)) {
    throw new Error(
      "Remote services are disabled. Set DOLLY_ENABLE_REMOTE_SERVICES=1 only after configuring Dolly-owned endpoints.",
    );
  }
}

export function isRemoteUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:" || protocol === "ws:" || protocol === "wss:";
  } catch {
    return false;
  }
}

/**
 * Electron's renderer can otherwise make direct fetch/XHR/WebSocket requests
 * without crossing an IPC handler. Keep desktop editing local by default and
 * require an explicit process-level opt-in for every remote request.
 */
export function installRendererNetworkPolicy(
  target: Session,
  enabled = remoteServicesEnabled(),
): void {
  target.webRequest.onBeforeRequest(
    { urls: REMOTE_REQUEST_PATTERNS },
    (_details, callback) => callback({ cancel: !enabled }),
  );
}
