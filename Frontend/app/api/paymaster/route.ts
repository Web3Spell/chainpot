import { NextResponse } from "next/server";
import { NETWORK } from "@/config/network";
import { getQuery } from "@/lib/server/db";
import { clientIp, limitResponse, rateLimit, readJson } from "@/lib/server/limits";
import { checkPaymasterRequest, paymasterUrl } from "@/lib/server/paymaster";

// POST /api/paymaster — ERC-7677 JSON-RPC for own-wallet members (see lib/server/paymaster.ts).

const rpcError = (id: unknown, code: number, message: string, status = 200) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });

export async function POST(req: Request) {
  const upstream = paymasterUrl();
  if (!upstream) return rpcError(null, -32000, "gas sponsorship is not configured", 503);

  let body: { id?: unknown; method?: unknown; params?: unknown };
  const query = getQuery();
  try {
    // Each sponsored transaction makes 2 calls (stub + final), so these are generous.
    await rateLimit(query, `ip:${clientIp(req)}:paymaster`, 120, 3600);
    body = await readJson(req, 16_384);
  } catch (err) {
    return limitResponse(err) ?? rpcError(null, -32700, "bad request", 400);
  }

  const check = checkPaymasterRequest(body, Object.values(NETWORK.addresses));
  if (!check.ok) return rpcError(body.id, check.code, check.message);
  try {
    await rateLimit(query, `sender:${check.sender}:paymaster`, 60, 3600);
  } catch (err) {
    return limitResponse(err) ?? rpcError(body.id, -32000, "rate limited", 429);
  }

  const res = await fetch(upstream, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: body.id ?? 1, method: body.method, params: body.params }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return rpcError(body.id, -32000, "sponsor unavailable", 502);
  return new NextResponse(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
}
