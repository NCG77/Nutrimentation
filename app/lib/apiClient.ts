"use client";

import { getClientAuth } from "./firebase";

export class ApiClientError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Fetch wrapper that attaches the active Firebase ID token and maps HTTP errors safely.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const user = getClientAuth()?.currentUser ?? null;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (user) {
    const token = await user.getIdToken();
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : null;

  if (!res.ok) {
    const message =
      (data && typeof data.error === "string" && data.error) ||
      (res.status === 401
        ? "Please sign in to continue."
        : res.status === 402
          ? "Monthly quota reached. Check Care+ (₹49/mo) to unlock more!"
          : res.status === 429
            ? "Too many quick requests — pause a few seconds and try again."
            : "Something went wrong. Please try again.");
    throw new ApiClientError(message, res.status, data?.code);
  }

  return data as T;
}
