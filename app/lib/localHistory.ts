import { ScanHistoryItem } from "./types";

export const HISTORY_TTL_DAYS = 30;
export const HISTORY_TTL_MS = HISTORY_TTL_DAYS * 24 * 60 * 60 * 1000;
export const HISTORY_MAX_ITEMS = 100;
const KEY_PREFIX = "nutrimentation_history_v1_";

function getKey(uid: string): string {
  return `${KEY_PREFIX}${uid}`;
}

function safeParseItems(raw: string | null): ScanHistoryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScanHistoryItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.barcode === "string" &&
        typeof item.productName === "string" &&
        typeof item.scannedAt === "string"
    );
  } catch {
    return [];
  }
}

function pruneAndBound(items: ScanHistoryItem[], now = Date.now()): {
  items: ScanHistoryItem[];
  prunedCount: number;
} {
  const cutoff = now - HISTORY_TTL_MS;
  const fresh = items
    .filter((item) => {
      const ts = Date.parse(item.scannedAt);
      return Number.isFinite(ts) && ts >= cutoff;
    })
    .sort((a, b) => Date.parse(b.scannedAt) - Date.parse(a.scannedAt));

  const bounded = fresh.slice(0, HISTORY_MAX_ITEMS);
  return {
    items: bounded,
    prunedCount: items.length - bounded.length,
  };
}

function writeItems(uid: string, items: ScanHistoryItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getKey(uid), JSON.stringify(items));
  } catch {
    // Storage full or blocked: retry keeping only the newest half
    try {
      localStorage.setItem(getKey(uid), JSON.stringify(items.slice(0, 25)));
    } catch {
      // Ignore unrecoverable private-mode / quota errors
    }
  }
}

/**
 * Strips heavy fields (such as full AI summaries or oversized image URLs) so
 * 30 days of local history stays tiny (~30–60 KB) even on older phones.
 */
function compactHistoryItem(item: ScanHistoryItem): ScanHistoryItem {
  return {
    id: item.id,
    barcode: item.barcode,
    productName: item.productName.slice(0, 120),
    brand: item.brand.slice(0, 80),
    imageUrl: null,
    score: Math.max(0, Math.min(100, Math.round(item.score))),
    tag: item.tag === "GREEN" || item.tag === "RED" ? item.tag : "YELLOW",
    profileId: item.profileId.slice(0, 64),
    favorite: Boolean(item.favorite),
    allergenAlert: Boolean(item.allergenAlert),
    aiSummarySnapshot: null,
    scannedAt: item.scannedAt,
  };
}

/**
 * Reads local scan history for a user, automatically purging entries older than
 * 30 days and enforcing the 100-item storage cap.
 */
export function loadLocalScanHistory(
  uid: string,
  maxItems = HISTORY_MAX_ITEMS,
  now = Date.now()
): ScanHistoryItem[] {
  if (typeof window === "undefined" || !uid) return [];
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(getKey(uid));
  } catch {
    return [];
  }
  const parsed = safeParseItems(raw);
  const { items, prunedCount } = pruneAndBound(parsed, now);
  if (prunedCount > 0) {
    writeItems(uid, items);
  }
  return items.slice(0, maxItems);
}

/**
 * Saves a scan to device-only localStorage, deduplicating by barcode (while
 * preserving favorite state) and pruning expired entries (> 30 days).
 */
export function saveLocalScanHistoryItem(
  uid: string,
  item: Omit<ScanHistoryItem, "id">,
  now = Date.now()
): ScanHistoryItem {
  const existing = loadLocalScanHistory(uid, HISTORY_MAX_ITEMS, now);
  const previousForBarcode = existing.find((entry) => entry.barcode === item.barcode);

  const entry: ScanHistoryItem = compactHistoryItem({
    ...item,
    id: `${item.barcode}_${now}`,
    favorite: item.favorite || Boolean(previousForBarcode?.favorite),
    scannedAt: item.scannedAt || new Date(now).toISOString(),
  });

  const withoutDuplicate = existing.filter((x) => x.barcode !== item.barcode);
  const { items } = pruneAndBound([entry, ...withoutDuplicate], now);
  writeItems(uid, items);
  return entry;
}

/**
 * Updates the favorite flag on a single local scan history entry for `uid`
 * and returns the updated history list.
 */
export function toggleLocalScanFavorite(
  uid: string,
  scanId: string,
  favorite: boolean,
  now = Date.now()
): ScanHistoryItem[] {
  const current = loadLocalScanHistory(uid, HISTORY_MAX_ITEMS, now);
  const updated = current.map((item) =>
    item.id === scanId ? { ...item, favorite } : item
  );
  writeItems(uid, updated);
  return updated;
}

/**
 * Removes a single local scan history entry by `scanId` for `uid` and returns
 * the remaining history list.
 */
export function deleteLocalScanHistoryItem(
  uid: string,
  scanId: string,
  now = Date.now()
): ScanHistoryItem[] {
  const current = loadLocalScanHistory(uid, HISTORY_MAX_ITEMS, now);
  const updated = current.filter((item) => item.id !== scanId);
  writeItems(uid, updated);
  return updated;
}

/**
 * Deletes all locally stored scan history entries for `uid`.
 */
export function clearLocalScanHistory(uid: string): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    localStorage.removeItem(getKey(uid));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns the whole number of days remaining before a scan entry reaches the
 * 30-day TTL (`0` if expired today or timestamp is invalid).
 */
export function getDaysUntilExpiry(scannedAt: string, now = Date.now()): number {
  const ts = Date.parse(scannedAt);
  if (!Number.isFinite(ts)) return 0;
  const remainingMs = ts + HISTORY_TTL_MS - now;
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

/**
 * Returns the active (non-expired, bounded) scan count and approximate UTF-16
 * byte footprint in `localStorage` for `uid`.
 */
export function getLocalHistoryStats(uid: string, now = Date.now()): {
  count: number;
  approxBytes: number;
} {
  if (typeof window === "undefined" || !uid) {
    return { count: 0, approxBytes: 0 };
  }
  const items = loadLocalScanHistory(uid, HISTORY_MAX_ITEMS, now);
  let approxBytes = 0;
  try {
    approxBytes = (localStorage.getItem(getKey(uid)) || "").length * 2;
  } catch {
    approxBytes = 0;
  }
  return { count: items.length, approxBytes };
}
