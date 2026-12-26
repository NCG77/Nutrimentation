import { ByokKeyType } from "./types";

const BYOK_STORAGE_KEY = "nutrimentation_byok_v1";

export interface ByokConfig {
  key: string;
  kind: ByokKeyType;
  saveMode: "device" | "session";
}

export function loadByokConfig(): ByokConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const rawSession = sessionStorage.getItem(BYOK_STORAGE_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as ByokConfig;
      if (parsed?.key) return { ...parsed, saveMode: "session" };
    }
    const rawLocal = localStorage.getItem(BYOK_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as ByokConfig;
      if (parsed?.key) return { ...parsed, saveMode: "device" };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveByokConfig(config: ByokConfig): void {
  if (typeof window === "undefined") return;
  clearByokConfig();
  const payload = JSON.stringify({
    key: config.key.trim(),
    kind: config.kind,
    saveMode: config.saveMode,
  });
  try {
    if (config.saveMode === "session") {
      sessionStorage.setItem(BYOK_STORAGE_KEY, payload);
    } else {
      localStorage.setItem(BYOK_STORAGE_KEY, payload);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearByokConfig(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(BYOK_STORAGE_KEY);
    localStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Returns request headers for attaching a user-supplied key over HTTPS only.
 * Never persisted in Firestore or logged on the server.
 */
export function getByokHeaders(forTask: "text" | "vision"): Record<string, string> {
  const cfg = loadByokConfig();
  if (!cfg || !cfg.key) return {};
  if (forTask === "text" && (cfg.kind === "text" || cfg.kind === "universal")) {
    return {
      "X-User-Key": cfg.key,
      "X-User-Key-Type": cfg.kind,
    };
  }
  if (forTask === "vision" && (cfg.kind === "vision" || cfg.kind === "universal")) {
    return {
      "X-User-Key": cfg.key,
      "X-User-Key-Type": cfg.kind,
    };
  }
  return {};
}
