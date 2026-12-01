import { NETWORK } from "@/config/network";

// ERC-7677 paymaster proxy for members who use their own wallet (Coinbase Wallet / Base Account and other
// wallets that support EIP-5792 `paymasterService`). The wallet calls /api/paymaster; we forward to CDP so
// the CDP URL (which carries the project key) never reaches the browser.
//
// Real enforcement is the CDP paymaster policy: allowlist ONLY the ChainPot contracts + USDC and set
// per-user / global spend caps in the CDP dashboard. These checks just stop obvious abuse early.

export const PAYMASTER_METHODS = ["pm_getPaymasterStubData", "pm_getPaymasterData"] as const;

export function paymasterUrl() {
  return process.env.PAYMASTER_URL?.trim() || process.env.AUTOPAY_PAYMASTER_URL?.trim() || undefined;
}

type Rpc = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
export type PaymasterCheck = { ok: true; sender: string } | { ok: false; code: number; message: string };

const hex = (v: unknown) => (typeof v === "string" && /^0x[0-9a-fA-F]*$/.test(v) ? v.toLowerCase() : undefined);

export function checkPaymasterRequest(body: Rpc, allowedTargets: readonly string[], chainId: number = NETWORK.chainId): PaymasterCheck {
  if (typeof body.method !== "string" || !(PAYMASTER_METHODS as readonly string[]).includes(body.method)) {
    return { ok: false, code: -32601, message: "method not allowed" };
  }
  const params = Array.isArray(body.params) ? body.params : [];
  const [op, , chain] = params as [Record<string, unknown> | undefined, unknown, unknown];
  const chainHex = hex(chain);
  if (!chainHex || Number(BigInt(chainHex)) !== chainId) return { ok: false, code: -32602, message: "wrong network" };
  const sender = hex(op?.sender);
  const callData = hex(op?.callData);
  if (!sender || sender.length !== 42 || !callData) return { ok: false, code: -32602, message: "bad user operation" };
  // The batch must touch ChainPot or USDC. The CDP allowlist decides whether every call is allowed.
  const targets = allowedTargets.map((a) => a.toLowerCase().slice(2));
  if (!targets.some((t) => callData.includes(t))) return { ok: false, code: -32602, message: "only ChainPot payments are sponsored" };
  return { ok: true, sender };
}
