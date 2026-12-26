const SESSION_ID_KEY = "nutrimentation_session_id";
const AUTH_CHANNEL_NAME = "nutrimentation_auth";
const LOGOUT_EVENT_KEY = "nutrimentation_logout_at";

export interface AuthBroadcastMessage {
  type: "LOGOUT" | "SESSION_REVOKED";
  at: number;
}

/**
 * Generates or retrieves a stable anonymous device-session identifier (no PII).
 */
export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = localStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(SESSION_ID_KEY, generated);
    return generated;
  } catch {
    return `sess_${Date.now()}`;
  }
}

/**
 * Parses a user agent into a short, friendly device label.
 */
export function describeDevice(userAgent: string): string {
  const ua = userAgent || "";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  let os = "Device";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "Mac";
  else if (/Linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

/**
 * Broadcasts logout or session revocation to all open browser tabs.
 */
export function broadcastAuthEvent(type: AuthBroadcastMessage["type"]): void {
  if (typeof window === "undefined") return;
  const payload: AuthBroadcastMessage = { type, at: Date.now() };
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Fallback below
  }
  try {
    localStorage.setItem(LOGOUT_EVENT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

/**
 * Subscribes to cross-tab logout/revocation events.
 */
export function subscribeAuthEvents(
  handler: (msg: AuthBroadcastMessage) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  let channel: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
        if (event.data && (event.data.type === "LOGOUT" || event.data.type === "SESSION_REVOKED")) {
          handler(event.data);
        }
      };
    }
  } catch {
    channel = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== LOGOUT_EVENT_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue) as AuthBroadcastMessage;
      if (parsed && (parsed.type === "LOGOUT" || parsed.type === "SESSION_REVOKED")) {
        handler(parsed);
      }
    } catch {
      // Ignore malformed storage payload
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    if (channel) {
      channel.close();
    }
  };
}
