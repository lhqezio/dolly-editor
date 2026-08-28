import { describe, expect, it, vi } from "vitest";
import type { Session } from "electron";
import {
  assertRemoteServicesEnabled,
  installRendererNetworkPolicy,
  isRemoteUrl,
  remoteServicesEnabled,
} from "./network-policy";

describe("remote network policy", () => {
  it("is disabled unless explicitly enabled", () => {
    expect(remoteServicesEnabled({})).toBe(false);
    expect(remoteServicesEnabled({ DOLLY_ENABLE_REMOTE_SERVICES: "0" })).toBe(false);
    expect(remoteServicesEnabled({ DOLLY_ENABLE_REMOTE_SERVICES: "1" })).toBe(true);
    expect(() => assertRemoteServicesEnabled({})).toThrow(/Remote services are disabled/);
  });

  it("recognizes only remote URL schemes", () => {
    expect(isRemoteUrl("https://example.com/video.mov")).toBe(true);
    expect(isRemoteUrl("ws://example.com/socket")).toBe(true);
    expect(isRemoteUrl("file:///tmp/video.mov")).toBe(false);
    expect(isRemoteUrl("app://dolly-editor/index.html")).toBe(false);
  });

  it("cancels renderer requests when remote services are disabled", () => {
    const onBeforeRequest = vi.fn();
    const target = { webRequest: { onBeforeRequest } } as unknown as Session;
    installRendererNetworkPolicy(target, false);

    const listener = onBeforeRequest.mock.calls[0][1] as (
      details: unknown,
      callback: (result: { cancel: boolean }) => void,
    ) => void;
    const callback = vi.fn();
    listener({}, callback);
    expect(callback).toHaveBeenCalledWith({ cancel: true });
  });
});
