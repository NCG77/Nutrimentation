import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  classifyProviderError,
  executeWithFallback,
  parseKeyList,
  ProviderSlot,
  resetAllBreakers,
} from "../app/lib/smartEngine";

const slotA: ProviderSlot = { id: "primary-1", provider: "groq", apiKey: "key_a_secret_123456", model: "m1" };
const slotB: ProviderSlot = { id: "backup-1", provider: "gemini", apiKey: "key_b_secret_123456", model: "m2" };

describe("smartEngine", () => {
  beforeEach(() => {
    resetAllBreakers();
  });

  it("deduplicates comma-separated key pools with single fallback key", () => {
    expect(parseKeyList("k1, k2,k1", "k2")).toEqual(["k1", "k2"]);
    expect(parseKeyList(undefined, "only")).toEqual(["only"]);
  });

  it("classifies 401 as non-transient and 429/503 as transient", () => {
    expect(classifyProviderError({ status: 401, message: "Invalid API key" }).transient).toBe(false);
    expect(classifyProviderError({ status: 429, message: "Rate limit" }).transient).toBe(true);
    expect(classifyProviderError(new Error("503 unavailable")).status).toBe(500);
  });

  it("fails over IMMEDIATELY on 401 expired key without retrying dead key", async () => {
    const calls: string[] = [];
    const sleep = vi.fn().mockResolvedValue(undefined);
    const { result, slotId } = await executeWithFallback(
      [slotA, slotB],
      async (slot) => {
        calls.push(slot.id);
        if (slot.id === "primary-1") {
          const e = new Error("Expired") as Error & { status: number };
          e.status = 401;
          throw e;
        }
        return "backup-ok";
      },
      { sleepFn: sleep }
    );
    expect(result).toBe("backup-ok");
    expect(slotId).toBe("backup-1");
    expect(calls).toEqual(["primary-1", "backup-1"]);
    expect(sleep).not.toHaveBeenCalled();

    // Circuit breaker skips slotA on next request!
    calls.length = 0;
    await executeWithFallback(
      [slotA, slotB],
      async (slot) => {
        calls.push(slot.id);
        return "second-ok";
      },
      { sleepFn: sleep }
    );
    expect(calls).toEqual(["backup-1"]);
  });

  it("retries transient 429 once with backoff before failing over", async () => {
    let attemptsA = 0;
    const sleep = vi.fn().mockResolvedValue(undefined);
    const { result } = await executeWithFallback(
      [slotA, slotB],
      async (slot) => {
        if (slot.id === "primary-1") {
          attemptsA++;
          const e = new Error("Too many requests") as Error & { status: number };
          e.status = 429;
          throw e;
        }
        return "recovered";
      },
      { sleepFn: sleep }
    );
    expect(attemptsA).toBe(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(result).toBe("recovered");
  });

  it("never leaks raw API keys in thrown error messages", async () => {
    await expect(
      executeWithFallback(
        [slotA],
        async () => {
          const e = new Error("Rejected key_a_secret_123456") as Error & { status: number };
          e.status = 401;
          throw e;
        },
        { allowRetry: false }
      )
    ).rejects.not.toThrow(/key_a_secret_123456/);
  });
});
