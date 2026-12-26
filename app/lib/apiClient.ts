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

async function performRequest(
  url: string,
  options: RequestInit,
  forceRefreshToken: boolean
): Promise<Response> {
  const user = getClientAuth()?.currentUser ?? null;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (user) {
    const token = await user.getIdToken(forceRefreshToken);
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(url, { ...options, headers });
}

/**
 * Authenticated fetch wrapper with automatic 1-time silent ID token refresh
 * and retry on 401, plus cross-tab revocation broadcast.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  let res = await performRequest(url, options, false);

  if (res.status === 401 && getClientAuth()?.currentUser) {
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
            : "Something went wrong. Please try again.");
    throw new ApiClientError(message, res.status, data?.code);
  }

  return data as T;
}
