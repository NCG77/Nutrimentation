import { ProductRecord } from "./types";

export const PRODUCT_CACHE_TTL_DAYS = 30;
export const PRODUCT_CACHE_TTL_MS = PRODUCT_CACHE_TTL_DAYS * 24 * 60 * 60 * 1000;
const PRODUCT_CACHE_MAX_ITEMS = 50;
const CACHE_KEY = "nutrimentation_product_cache_v1";

interface CachedProductEntry {
  product: ProductRecord;
  cachedAt: number;
}

type CacheMap = Record<string, CachedProductEntry>;

function readCacheMap(): CacheMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as CacheMap;
  } catch {
    return {};
  }
}

function writeCacheMap(map: CacheMap): void {
  if (typeof window === "undefined") return;
  const entries = Object.entries(map).sort((a, b) => b[1].cachedAt - a[1].cachedAt);
  const bounded: CacheMap = {};
  for (const [barcode, entry] of entries.slice(0, PRODUCT_CACHE_MAX_ITEMS)) {
    bounded[barcode] = entry;
  }
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(bounded));
  } catch {
    // Quota tight: keep only the newest 15 items
    const smaller: CacheMap = {};
    for (const [barcode, entry] of entries.slice(0, 15)) {
      smaller[barcode] = entry;
    }
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(smaller));
    } catch {
      // Ignore unrecoverable quota / private-mode errors
    }
  }
}

/**
 * Strips image URLs/blobs and caps ingredients text length so cached products
 * remain tiny in localStorage and fast to parse on older phones.
 */
function compactProduct(product: ProductRecord): ProductRecord {
  return {
    ...product,
    imageUrl: null,
    ingredientsText: (product.ingredientsText || "").slice(0, 2000),
    allergensText: (product.allergensText || "").slice(0, 400),
  };
}

/**
 * Saves a product locally on device (30-day TTL, max 50 items).
 * User-confirmed label OCR/manual overrides remain preferred for 30 days.
 */
export function saveLocalProductCache(
  product: ProductRecord,
  now = Date.now()
): void {
  if (typeof window === "undefined" || !product.barcode) return;
  const map = readCacheMap();
  map[product.barcode] = {
    product: compactProduct(product),
    cachedAt: now,
  };
  writeCacheMap(map);
}

/**
 * Looks up a cached product. When `allowStale` is true, expired entries are
 * returned with `isStale: true` for offline mall / timeout fallbacks.
 */
export function loadLocalProductCache(
  barcode: string,
  options: { allowStale?: boolean; now?: number } = {}
): { product: ProductRecord; isFresh: boolean; ageDays: number } | null {
  if (typeof window === "undefined" || !barcode) return null;
  const now = options.now ?? Date.now();
  const map = readCacheMap();
  const entry = map[barcode];
  if (!entry || !entry.product) return null;

  const ageMs = now - entry.cachedAt;
  const ageDays = Math.max(0, Math.floor(ageMs / (24 * 60 * 60 * 1000)));
  const isFresh = ageMs <= PRODUCT_CACHE_TTL_MS;

  if (!isFresh && !options.allowStale) {
    return null;
  }

  return {
    product: {
      ...entry.product,
      isStale: !isFresh || Boolean(entry.product.isStale),
    },
    isFresh,
    ageDays,
  };
}

/**
 * Deletes the entire device-local product cache from `localStorage`.
 */
export function clearLocalProductCache(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}
