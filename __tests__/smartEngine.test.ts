import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildByokSlot,
  buildTextProviderSlots,
  buildVisionProviderSlots,
  classifyProviderError,
  executeWithFallback,
  extractJsonObject,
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

  it("extracts JSON cleanly from raw, fenced, and prose-wrapped responses", () => {
    expect(extractJsonObject('{"verdict_headline":"Great pick"}')).toBe('{"verdict_headline":"Great pick"}');
    expect(extractJsonObject('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJsonObject('Sure! Here is your check:\n{"a":2,"b":"ok"}\nHope it helps.')).toBe('{"a":2,"b":"ok"}');
    expect(extractJsonObject("")).toBe("{}");
  });

  it("uses active non-deprecated model defaults for text, vision, and BYOK", () => {
    const prevGroq = process.env.GROQ_API_KEY;
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOr = process.env.OPENROUTER_API_KEY;
    try {
      process.env.GROQ_API_KEY = "gsk_test_1234567890";
      process.env.GEMINI_API_KEY = "AIza_test_1234567890";
      process.env.OPENROUTER_API_KEY = "sk-or-test-1234567890";

      const freeSlots = buildTextProviderSlots(false);
      expect(freeSlots[0].model).toBe("openai/gpt-oss-20b");
      expect(freeSlots.some((s) => s.model === "gemini-2.5-flash-lite")).toBe(true);
      expect(freeSlots.some((s) => s.model === "gemini-3.5-flash-lite")).toBe(true);
      expect(freeSlots.some((s) => s.model === "openrouter/free")).toBe(true);

      const paidSlots = buildTextProviderSlots(true);
      expect(paidSlots[0].model).toBe("openai/gpt-oss-120b");

      const visionSlots = buildVisionProviderSlots();
      expect(visionSlots[0].model).toBe("gemini-2.5-flash-lite");
      expect(visionSlots[1].model).toBe("gemini-3.5-flash-lite");

      expect(buildByokSlot({ key: "gsk_test_key_123456", kind: "text" }, "text").model).toBe(
        "openai/gpt-oss-120b"
      );
    } finally {
      if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prevGroq;
      if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGemini;
      if (prevOr === undefined) delete process.env.OPENROUTER_API_KEY;
      else process.env.OPENROUTER_API_KEY = prevOr;
    }
  });

  it("classifies 401/404 as non-transient and 429/503 as transient", () => {
    expect(classifyProviderError({ status: 401, message: "Invalid API key" }).transient).toBe(false);
    expect(classifyProviderError(new Error("model_decommissioned")).status).toBe(404);
    expect(classifyProviderError(new Error("model_decommissioned")).transient).toBe(false);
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
