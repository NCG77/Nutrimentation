"use client";

import { getClientAuth } from "./firebase";
import { broadcastAuthEvent } from "./sessionManager";

export class ApiClientError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiFetchOptions extends RequestInit {
  /** Client timeout in ms so requests fail fast in slow-signal malls (default: `10000`). */
  timeoutMs?: number;
}

async function performRequest(
  url: string,
  options: ApiFetchOptions,
  forceRefreshToken: boolean
): Promise<Response> {
  const { timeoutMs = 10000, signal: externalSignal, ...rest } = options;
  const user = getClientAuth()?.currentUser ?? null;
  const headers = new Headers(rest.headers);
  if (!headers.has("Content-Type") && rest.body) {
    headers.set("Content-Type", "application/json");
  }
  if (user) {
    const token = await user.getIdToken(forceRefreshToken);
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), timeoutMs);
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, { ...rest, headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

/**
 * Authenticated fetch wrapper with fast offline detection, request timeout,
 * automatic 1-time silent ID token refresh on 401, and cross-tab revocation broadcast.
 *
 * Throws `ApiClientError` with:
 * - `status: 0, code: "OFFLINE"` when `navigator.onLine === false`
 * - `status: 0, code: "TIMEOUT"` when aborted (timeout or external signal)
 * - `status: 0, code: "NETWORK_ERROR"` on transport failures
 * - HTTP status and server `code` / `reason` on non-2xx JSON responses
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new ApiClientError(
      "You appear to be offline. Saved scans still work — or snap the label manually!",
      0,
      "OFFLINE"
    );
  }

  let res: Response;
  try {
    res = await performRequest(url, options, false);
  } catch (err) {
    const isAbort =
      err instanceof DOMException && err.name === "AbortError";
    throw new ApiClientError(
      isAbort
        ? "Slow connection — request timed out. Try again or snap the label directly."
        : "Network unavailable right now. Check your signal and try again.",
      0,
      isAbort ? "TIMEOUT" : "NETWORK_ERROR"
    );
  }

  if (
    res.status === 401 &&
    getClientAuth()?.currentUser &&
    (typeof navigator === "undefined" || navigator.onLine !== false)
  ) {
    try {
      res = await performRequest(url, options, true);
    } catch {
      // Fall through to error mapping
    }
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : null;

  if (!res.ok) {
    if (res.status === 401 && /signed out|revoked/i.test(String(data?.error || ""))) {
      broadcastAuthEvent("SESSION_REVOKED");
    }
    const message =
      (data && typeof data.error === "string" && data.error) ||
      (res.status === 401
        ? "Your session expired. Please sign in again."
        : res.status === 402
          ? "Monthly limit reached. Check Care+ (₹49/mo) to unlock more!"
          : res.status === 429
            ? "Too many quick requests — pause a few seconds and try again."
            : res.status === 503
              ? "Service temporarily slow or unavailable. Try again in a moment."
              : "Something went wrong. Please try again.");
    throw new ApiClientError(message, res.status, data?.code || data?.reason);
  }

  return data as T;
}
