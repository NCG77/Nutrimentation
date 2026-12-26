import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import {
  buildByokSlot,
  callTextSlot,
  classifyProviderError,
  extractByokFromRequest,
} from "@/app/lib/smartEngine";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`byok-verify:${user.uid}`, 8, 60_000);

    const byok = extractByokFromRequest(req);
    if (!byok) {
      return jsonError("Please paste a valid key before testing.", 400);
    }

    const slot = buildByokSlot(byok, "text");
    try {
      await callTextSlot(slot, 'Return {"ok":true}', "ping", 160);
      return Response.json({
        success: true,
        valid: true,
        message: "Key works! You have up to 100 free own-key scans each month.",
      });
    } catch (err) {
      const info = classifyProviderError(err);
      return Response.json(
        {
          success: false,
          valid: false,
          message:
            info.status === 401 || info.status === 403
              ? "That key was rejected or expired. Double-check the key type and try again."
              : info.status === 429
                ? "That key hit its rate limit right now. Try again in a minute."
                : "Could not reach the provider to verify this key right now.",
        },
        { status: 400 }
      );
    }
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    return jsonError("Could not test key right now.", 500);
  }
}
