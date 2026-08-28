/**
 * Centralized API endpoint configuration.
 *
 * All external service URLs should be defined here so they can be
 * swapped for different environments or self-hosted instances.
 */

function endpoint(value: string | undefined): string {
  return value?.trim().replace(/\/$/, "") ?? "";
}

/** Dolly-owned services are intentionally unconfigured in a default build. */
export const DOLLY_CLOUD_URL = endpoint(import.meta.env.VITE_DOLLY_CLOUD_URL);
export const DOLLY_TTS_URL = endpoint(import.meta.env.VITE_DOLLY_TTS_URL);
export const DOLLY_TRANSCRIBE_URL = endpoint(
  import.meta.env.VITE_DOLLY_TRANSCRIBE_URL,
);

export function requireConfiguredEndpoint(value: string, label: string): string {
  if (!value) throw new Error(`${label} is not configured for this Dolly Editor build.`);
  return value;
}

/**
 * Third-party API base URLs.
 * These are used by the api-proxy service in dev mode (direct calls)
 * and by the Cloudflare Pages Function proxy in production.
 * Application code should use apiFetch() from services/api-proxy.ts
 * instead of importing these directly.
 */
