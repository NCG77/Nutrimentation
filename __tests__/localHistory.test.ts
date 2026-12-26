import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLocalScanHistory,
  deleteLocalScanHistoryItem,
  getDaysUntilExpiry,
  HISTORY_MAX_ITEMS,
  HISTORY_TTL_MS,
  loadLocalScanHistory,
  saveLocalScanHistoryItem,
  toggleLocalScanFavorite,
} from "../app/lib/localHistory";
import {
  clearLocalProductCache,
  loadLocalProductCache,
  PRODUCT_CACHE_TTL_MS,
  saveLocalProductCache,
} from "../app/lib/localProductCache";
import { ProductRecord } from "../app/lib/types";

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
  removeItem(key: string) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
}

const makeProduct = (barcode: string, name = "Masala Oats"): ProductRecord => ({
  barcode,
  name,
  brand: "LocalBrand",
  category: "Snacks",
  imageUrl: "https://example.com/big-image.png",
  allergensText: "",
  ingredientsText: "Oats, spices",
  origin: "India",
  nutriments: {
    kcal: 380,
    fatG: 8,
    saturatedFatG: 1.5,
    transFatG: 0,
    carbsG: 65,
    sugarsG: 4,
    proteinG: 11,
    fiberG: 9,
    sodiumMg: 420,
    servingSize: "30g",
  },
  source: "manual-entry",
  confidence: "medium",
  nutritionScoreBase: 76,
  updatedAt: new Date(1_700_000_000_000).toISOString(),
});

describe("localHistory", () => {
  const storage = new MemoryStorage();
  const baseNow = 1_700_000_000_000;

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("auto-deletes items older than 30 days on read", () => {
    saveLocalScanHistoryItem(
      "userA",
      {
        barcode: "8901058851298",
        productName: "Old Snack",
        brand: "Brand",
        imageUrl: null,
        score: 50,
        tag: "YELLOW",
        profileId: "primary",
        favorite: false,
        allergenAlert: false,
        aiSummarySnapshot: null,
        scannedAt: new Date(baseNow).toISOString(),
      },
      baseNow
    );

    const after31Days = baseNow + HISTORY_TTL_MS + 60_000;
    expect(loadLocalScanHistory("userA", 50, after31Days)).toEqual([]);
  });

  it("keeps items isolated per user ID", () => {
    saveLocalScanHistoryItem(
      "alice",
      {
        barcode: "8901111111111",
        productName: "Alice Snack",
        brand: "B",
        imageUrl: null,
        score: 80,
        tag: "GREEN",
        profileId: "primary",
        favorite: false,
        allergenAlert: false,
        aiSummarySnapshot: null,
        scannedAt: new Date(baseNow).toISOString(),
      },
      baseNow
    );
    expect(loadLocalScanHistory("alice", 50, baseNow)).toHaveLength(1);
    expect(loadLocalScanHistory("bob", 50, baseNow)).toHaveLength(0);
  });

  it("deduplicates repeated barcode scans while preserving favorite state", () => {
    const first = saveLocalScanHistoryItem(
      "u1",
      {
        barcode: "8901491101837",
        productName: "Chips",
        brand: "Lay's",
        imageUrl: "https://example.com/img.png",
        score: 40,
        tag: "RED",
        profileId: "primary",
        favorite: false,
        allergenAlert: false,
        aiSummarySnapshot: null,
        scannedAt: new Date(baseNow).toISOString(),
      },
      baseNow
    );
    toggleLocalScanFavorite("u1", first.id, true, baseNow + 1000);

    saveLocalScanHistoryItem(
      "u1",
      {
        barcode: "8901491101837",
        productName: "Chips",
        brand: "Lay's",
        imageUrl: "https://example.com/img.png",
        score: 42,
        tag: "RED",
        profileId: "primary",
        favorite: false,
        allergenAlert: false,
        aiSummarySnapshot: null,
        scannedAt: new Date(baseNow + 2000).toISOString(),
      },
      baseNow + 2000
    );

    const list = loadLocalScanHistory("u1", 50, baseNow + 2000);
    expect(list).toHaveLength(1);
    expect(list[0].favorite).toBe(true);
    expect(list[0].imageUrl).toBeNull();
    expect(list[0].score).toBe(42);
  });

  it("caps stored history at HISTORY_MAX_ITEMS and supports delete/clear", () => {
    for (let i = 0; i < HISTORY_MAX_ITEMS + 15; i++) {
      saveLocalScanHistoryItem(
        "u1",
        {
          barcode: `8900000000${String(i).padStart(3, "0")}`,
          productName: `Snack ${i}`,
          brand: "B",
          imageUrl: null,
          score: 60,
          tag: "YELLOW",
          profileId: "primary",
          favorite: false,
          allergenAlert: false,
          aiSummarySnapshot: null,
          scannedAt: new Date(baseNow + i * 1000).toISOString(),
        },
        baseNow + i * 1000
      );
    }

    const loaded = loadLocalScanHistory("u1", HISTORY_MAX_ITEMS + 20, baseNow + 200_000);
    expect(loaded).toHaveLength(HISTORY_MAX_ITEMS);

    const afterDelete = deleteLocalScanHistoryItem("u1", loaded[0].id, baseNow + 200_000);
    expect(afterDelete).toHaveLength(HISTORY_MAX_ITEMS - 1);

    clearLocalScanHistory("u1");
    expect(loadLocalScanHistory("u1", 50, baseNow + 200_000)).toHaveLength(0);
  });

  it("computes remaining expiry days accurately", () => {
    const tenDaysLater = baseNow + 10 * 24 * 60 * 60 * 1000;
    expect(getDaysUntilExpiry(new Date(baseNow).toISOString(), tenDaysLater)).toBe(20);
  });
});

describe("localProductCache", () => {
  const storage = new MemoryStorage();
  const baseNow = 1_700_000_000_000;

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("strips image URLs and supports fresh vs stale fallback lookups", () => {
    saveLocalProductCache(makeProduct("8909999999999"), baseNow);

    const fresh = loadLocalProductCache("8909999999999", { now: baseNow + 5000 });
    expect(fresh?.isFresh).toBe(true);
    expect(fresh?.product.imageUrl).toBeNull();

    const after31Days = baseNow + PRODUCT_CACHE_TTL_MS + 1000;
    expect(loadLocalProductCache("8909999999999", { allowStale: false, now: after31Days })).toBeNull();

    const stale = loadLocalProductCache("8909999999999", { allowStale: true, now: after31Days });
    expect(stale?.isFresh).toBe(false);
    expect(stale?.product.isStale).toBe(true);

    clearLocalProductCache();
    expect(loadLocalProductCache("8909999999999", { allowStale: true, now: baseNow })).toBeNull();
  });
});
