import crypto from "crypto";
import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";
import { ByokKeyType } from "./types";

export interface ProviderSlot {
  id: string;
  provider: "groq" | "gemini" | "openrouter";
  apiKey: string;
  model: string;
}

export interface EngineFailure {
  status: number;
  message: string;
  transient: boolean;
}

const BREAKER_COOLDOWN_MS = 5 * 60 * 1000;
const unhealthySlots = new Map<string, number>();

function slotFingerprint(slot: ProviderSlot): string {
  const keyHash = crypto.createHash("sha256").update(slot.apiKey).digest("hex").slice(0, 10);
  return `${slot.provider}:${keyHash}:${slot.model}`;
}

export function isSlotHealthy(slot: ProviderSlot, now = Date.now()): boolean {
  const until = unhealthySlots.get(slotFingerprint(slot));
  if (!until) return true;
  if (now >= until) {
    unhealthySlots.delete(slotFingerprint(slot));
    return true;
  }
  return false;
}

export function tripSlotBreaker(slot: ProviderSlot, now = Date.now()): void {
  unhealthySlots.set(slotFingerprint(slot), now + BREAKER_COOLDOWN_MS);
}

export function resetAllBreakers(): void {
  unhealthySlots.clear();
}

export function parseKeyList(multiEnv: string | undefined, singleEnv: string | undefined): string[] {
  const combined = [multiEnv || "", singleEnv || ""].join(",");
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of combined.split(",")) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      keys.push(trimmed);
    }
  }
  return keys;
}

export function extractByokFromRequest(req: Request): {
  key: string;
  kind: ByokKeyType;
} | null {
  const rawKey = (req.headers.get("x-user-key") || "").trim();
  if (!rawKey) return null;
  if (rawKey.length < 16 || rawKey.length > 260 || /\s/.test(rawKey)) {
    return null;
  }
  const rawType = (req.headers.get("x-user-key-type") || "").trim();
  const kind: ByokKeyType =
    rawType === "vision" || rawType === "universal" ? rawType : "text";
  return { key: rawKey, kind };
}

export function classifyProviderError(err: unknown): EngineFailure {
  const rec = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
  const msg = typeof rec.message === "string" ? rec.message : String(err || "Provider error");
  const status =
    typeof rec.status === "number"
      ? rec.status
      : typeof rec.statusCode === "number"
        ? rec.statusCode
        : /401|unauthorized|invalid api key|api_key_invalid/i.test(msg)
          ? 401
          : /403|forbidden|permission/i.test(msg)
            ? 403
            : /404|model_not_found|model_decommissioned|decommissioned|does not exist/i.test(msg)
              ? 404
              : /400|json_validate_failed|bad request/i.test(msg)
                ? 400
                : /429|rate limit|quota|resource_exhausted/i.test(msg)
                  ? 429
                  : /timeout|aborted|ECONNRESET|ETIMEDOUT/i.test(msg)
                    ? 504
                    : 500;
  const transient = status === 429 || status === 502 || status === 503 || status === 504;
  return { status, message: msg, transient };
}

async function sleepWithJitter(baseMs = 320): Promise<void> {
  const delay = baseMs + Math.floor(Math.random() * 350);
  await new Promise((r) => setTimeout(r, delay));
}

export function extractJsonObject(rawText: string): string {
  const trimmed = (rawText || "").trim();
  if (!trimmed) return "{}";

  // Strip optional markdown code fences (```json ... ``` or ``` ... ```)
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (unfenced.startsWith("{") && unfenced.endsWith("}")) {
    return unfenced;
  }

  const firstBrace = unfenced.indexOf("{");
  const lastBrace = unfenced.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return unfenced.slice(firstBrace, lastBrace + 1);
  }
  return unfenced;
}

export function buildTextProviderSlots(preferStrongModel: boolean): ProviderSlot[] {
  const slots: ProviderSlot[] = [];
  const groqKeys = parseKeyList(process.env.GROQ_API_KEYS, process.env.GROQ_API_KEY);
  const groqModel =
    (process.env.GROQ_TEXT_MODEL || "").trim() ||
    (preferStrongModel ? "openai/gpt-oss-120b" : "openai/gpt-oss-20b");
  groqKeys.forEach((apiKey, idx) => {
    slots.push({ id: `text-primary-${idx + 1}`, provider: "groq", apiKey, model: groqModel });
  });

  const geminiKeys = parseKeyList(process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY);
  const geminiModel = (process.env.GEMINI_TEXT_MODEL || "").trim() || "gemini-2.5-flash-lite";
  geminiKeys.forEach((apiKey, idx) => {
    slots.push({
      id: `text-backup-${idx + 1}`,
      provider: "gemini",
      apiKey,
      model: geminiModel,
    });
    if (geminiModel !== "gemini-3.5-flash-lite") {
      slots.push({
        id: `text-backup-v2-${idx + 1}`,
        provider: "gemini",
        apiKey,
        model: "gemini-3.5-flash-lite",
      });
    }
  });

  const openRouterKeys = parseKeyList(process.env.OPENROUTER_API_KEYS, process.env.OPENROUTER_API_KEY);
  const openRouterModel = (process.env.OPENROUTER_TEXT_MODEL || "").trim() || "openrouter/free";
  openRouterKeys.forEach((apiKey, idx) => {
    slots.push({
      id: `text-fallback-${idx + 1}`,
      provider: "openrouter",
      apiKey,
      model: openRouterModel,
    });
  });

  return slots;
}

export function buildVisionProviderSlots(): ProviderSlot[] {
  const slots: ProviderSlot[] = [];
  const geminiKeys = parseKeyList(process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY);
  const geminiVisionModel =
    (process.env.GEMINI_VISION_MODEL || "").trim() || "gemini-2.5-flash-lite";
  geminiKeys.forEach((apiKey, idx) => {
    slots.push({
      id: `vision-primary-${idx + 1}`,
      provider: "gemini",
      apiKey,
      model: geminiVisionModel,
    });
    if (geminiVisionModel !== "gemini-3.5-flash-lite") {
      slots.push({
        id: `vision-hd-${idx + 1}`,
        provider: "gemini",
        apiKey,
        model: "gemini-3.5-flash-lite",
      });
    }
  });

  const openRouterKeys = parseKeyList(process.env.OPENROUTER_API_KEYS, process.env.OPENROUTER_API_KEY);
  const openRouterVisionModel =
    (process.env.OPENROUTER_VISION_MODEL || "").trim() || "google/gemini-2.5-flash-lite";
  openRouterKeys.forEach((apiKey, idx) => {
    slots.push({
      id: `vision-fallback-${idx + 1}`,
      provider: "openrouter",
      apiKey,
      model: openRouterVisionModel,
    });
  });

  return slots;
}

export function buildByokSlot(
  byok: { key: string; kind: ByokKeyType },
  task: "text" | "vision"
): ProviderSlot {
  if (byok.kind === "universal") {
    return {
      id: "byok-universal",
      provider: "openrouter",
      apiKey: byok.key,
      model: task === "vision" ? "google/gemini-2.5-flash-lite" : "meta-llama/llama-3.3-70b-instruct",
    };
  }
  if (byok.kind === "vision") {
    return {
      id: "byok-vision",
      provider: "gemini",
      apiKey: byok.key,
      model: "gemini-2.5-flash-lite",
    };
  }
  return {
    id: "byok-text",
    provider: "groq",
    apiKey: byok.key,
    model: "openai/gpt-oss-120b",
  };
}

/**
 * Executes a function across a pool of provider slots with:
 * - Immediate failover on 401/403 (expired/revoked key)
 * - 1 jittered backoff retry on transient 429/503/timeout
 * - 5-minute in-memory circuit breaker per unhealthy slot
 * - Zero API key leakage in logs or thrown errors
 */
export async function executeWithFallback<T>(
  slots: ProviderSlot[],
  runner: (slot: ProviderSlot) => Promise<T>,
  opts: { allowRetry?: boolean; sleepFn?: (ms: number) => Promise<void> } = {}
): Promise<{ result: T; slotId: string }> {
  const sleep = opts.sleepFn ?? sleepWithJitter;
  const allowRetry = opts.allowRetry ?? true;

  const healthy = slots.filter((s) => isSlotHealthy(s));
  const candidates = healthy.length > 0 ? healthy : slots;
  if (candidates.length === 0) {
    throw new Error("No processing providers configured.");
  }

  let lastStatus = 500;
  for (const slot of candidates) {
    const attempts = allowRetry ? 2 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const result = await runner(slot);
        return { result, slotId: slot.id };
      } catch (err) {
        const info = classifyProviderError(err);
        lastStatus = info.status;
        console.warn(
          `[smartEngine] slot=${slot.id} attempt=${attempt} status=${info.status} transient=${info.transient}`
        );

        if (info.status === 401 || info.status === 403) {
          tripSlotBreaker(slot);
          break; // Immediately move to next backup slot
        }

        if (info.transient && attempt < attempts) {
          await sleep(320);
          continue;
        }

        tripSlotBreaker(slot);
        break;
      }
    }
  }

  const finalErr = new Error(
    lastStatus === 401 || lastStatus === 403
      ? "The configured key was rejected or expired."
      : "Smart story service is temporarily busy. Please try again shortly."
  ) as Error & { status: number };
  finalErr.status = lastStatus;
  throw finalErr;
}

export async function callTextSlot(
  slot: ProviderSlot,
  systemPrompt: string,
  userContent: string,
  maxTokens = 900
): Promise<string> {
  if (slot.provider === "groq") {
    const groq = new Groq({ apiKey: slot.apiKey });
    const isGptOss = slot.model.startsWith("openai/gpt-oss");
    const completion = await groq.chat.completions.create({
      model: slot.model,
      temperature: 0.25,
      max_completion_tokens: maxTokens,
      response_format: { type: "json_object" },
      ...(isGptOss ? { reasoning_effort: "low" as const, include_reasoning: false } : {}),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    });
    return completion.choices[0]?.message?.content || "{}";
  }

  if (slot.provider === "gemini") {
    const ai = new GoogleGenAI({ apiKey: slot.apiKey });
    const response = await ai.models.generateContent({
      model: slot.model,
      contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nDATA:\n${userContent}` }] }],
      config: { responseMimeType: "application/json", temperature: 0.25 },
    });
    return response.text || "{}";
  }

  // OpenRouter / OpenAI-compatible REST fallback
  const body: Record<string, unknown> = {
    model: slot.model,
    temperature: 0.25,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
  };
  if (slot.model !== "openrouter/free") {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${slot.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    const err = new Error(`Fallback HTTP ${res.status}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || "{}";
}

export async function callVisionSlot(
  slot: ProviderSlot,
  prompt: string,
  images: Array<{ mimeType: string; base64Data: string }>
): Promise<string> {
  if (slot.provider === "gemini") {
    const ai = new GoogleGenAI({ apiKey: slot.apiKey });
    const response = await ai.models.generateContent({
      model: slot.model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            ...images.map((img) => ({
              inlineData: { mimeType: img.mimeType, data: img.base64Data },
            })),
          ],
        },
      ],
      config: { responseMimeType: "application/json", temperature: 0.1 },
    });
    return response.text || "{}";
  }

  // OpenRouter multimodal fallback
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${slot.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: slot.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            ...images.map((img) => ({
              type: "image_url",
              image_url: { url: `data:${img.mimeType};base64,${img.base64Data}` },
            })),
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(14_000),
  });
  if (!res.ok) {
    const err = new Error(`Vision fallback HTTP ${res.status}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || "{}";
}
