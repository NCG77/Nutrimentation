import { describe, expect, it } from "vitest";
import { describeDevice } from "../app/lib/sessionManager";

describe("sessionManager", () => {
  it("parses common mobile and desktop user agents into friendly device labels", () => {
    expect(
      describeDevice("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/125.0 Safari/537.36")
    ).toBe("Chrome on Android");
    expect(
      describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")
    ).toBe("Safari on iPhone");
    expect(
      describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0 Edg/125.0")
    ).toBe("Edge on Windows");
  });
});
