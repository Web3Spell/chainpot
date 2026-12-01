import { describe, expect, it } from "vitest";
import { redactSecrets } from "./redact";

describe("redactSecrets", () => {
  it("removes provider URLs (with keys) and request dumps, keeps the reason", () => {
    const raw = 'Requested resource not available.\n\nURL: https://api.developer.coinbase.com/rpc/v1/base/SECRETKEY123\nRequest body: {"method":"x"}\n\nDetails: request denied\nVersion: viem@2.57.5';
    const out = redactSecrets(raw);
    expect(out).not.toContain("SECRETKEY123");
    expect(out).not.toContain("Request body");
    expect(out).toContain("Requested resource not available.");
    expect(out).toContain("Details: request denied");
  });

  it("replaces inline URLs with their host", () => {
    expect(redactSecrets("failed at https://rpc.example.com/v2/abc?key=1 now")).toBe("failed at [rpc.example.com] now");
  });
});
