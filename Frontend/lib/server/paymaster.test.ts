import { describe, expect, it } from "vitest";
import { checkPaymasterRequest } from "./paymaster";

const engine = "0xE6F857BA235B9a1460322adB75Cb7A76D385568c";
const sender = "0x1111111111111111111111111111111111111111";
const call = (target: string) => `0xdeadbeef000000000000000000000000${target.slice(2).toLowerCase()}00`;
const req = (over: Partial<{ method: string; chain: string; callData: string; sender: string }> = {}) => ({
  method: over.method ?? "pm_getPaymasterStubData",
  params: [{ sender: over.sender ?? sender, callData: over.callData ?? call(engine) }, "0x0000000071727De22E5E9d8BAf0edAc6f37da032", over.chain ?? "0x2105", {}],
});

describe("checkPaymasterRequest", () => {
  it("accepts a Base mainnet batch that calls ChainPot", () => {
    expect(checkPaymasterRequest(req(), [engine], 8453)).toEqual({ ok: true, sender });
    expect(checkPaymasterRequest(req({ method: "pm_getPaymasterData" }), [engine], 8453).ok).toBe(true);
  });

  it("refuses other methods, other networks and batches that never touch ChainPot", () => {
    expect(checkPaymasterRequest(req({ method: "eth_sendRawTransaction" }), [engine], 8453).ok).toBe(false);
    expect(checkPaymasterRequest(req({ chain: "0x14a34" }), [engine], 8453).ok).toBe(false);
    expect(checkPaymasterRequest(req({ callData: call("0x2222222222222222222222222222222222222222") }), [engine], 8453).ok).toBe(false);
    expect(checkPaymasterRequest(req({ sender: "nope" }), [engine], 8453).ok).toBe(false);
  });
});
