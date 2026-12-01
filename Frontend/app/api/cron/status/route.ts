import { NextResponse } from "next/server";
import { getQuery } from "@/lib/server/db";
import { requireCron } from "@/lib/server/route-auth";
import { NETWORK } from "@/config/network";

// GET /api/cron/status — setup checklist for reminders + autopay, behind `Authorization: Bearer $CRON_SECRET`.
// Reports only whether each piece is configured (true/false) and recent activity counts. Never values.
export const dynamic = "force-dynamic";

const set = (v: string | undefined) => !!v?.trim();

export async function GET(req: Request) {
  const denied = requireCron(req);
  if (denied) return denied;

  const env = process.env;
  const key = env.AUTOPAY_KEY_ENCRYPTION_KEY ? Buffer.from(env.AUTOPAY_KEY_ENCRYPTION_KEY, "base64") : undefined;
  const config = {
    network: NETWORK.id,
    database: set(env.DATABASE_URL),
    email: set(env.RESEND_API_KEY) && set(env.REMINDER_EMAIL_FROM),
    sms: set(env.TWILIO_ACCOUNT_SID) && set(env.TWILIO_AUTH_TOKEN) && set(env.TWILIO_SMS_FROM),
    whatsapp: set(env.TWILIO_ACCOUNT_SID) && set(env.TWILIO_AUTH_TOKEN) && set(env.TWILIO_WHATSAPP_FROM),
    appUrl: set(env.APP_URL),
    autopay: {
      ready: key?.length === 32 && set(env.CRON_SECRET) && set(env.AUTOPAY_BUNDLER_URL) && (set(env.AUTOPAY_PAYMASTER_URL) || env.NEXT_PUBLIC_GAS_SPONSORED === "false"),
      encryptionKeyValid: key?.length === 32,
      bundlerUrl: set(env.AUTOPAY_BUNDLER_URL),
      paymasterUrl: set(env.AUTOPAY_PAYMASTER_URL),
    },
  };

  const query = getQuery();
  let activity: Record<string, unknown> = { error: "no database" };
  if (query) {
    try {
      const [[r], [s], [m]] = await Promise.all([
        query<{ n: number }>(`select count(distinct c.user_id)::int as n from contact_methods c where c.verified_at is not null`),
        query<{ n: number }>(`select count(*)::int as n from notification_log where sent_at > now() - interval '24 hours'`),
        query<{ n: number }>(`select count(*)::int as n from autopay_mandates where status = 'active'`),
      ]);
      // Per-mandate state, so a payment that didn't happen shows why (no secrets, short addresses).
      const mandates = await query<{ engine: string; pot_id: string; address: string; last_paid_cycle: number | null; last_attempt_at: string | null; last_error: string | null }>(
        `select engine, pot_id::text, address, last_paid_cycle, last_attempt_at, last_error from autopay_mandates where status = 'active' order by created_at desc limit 20`,
      );
      activity = {
        membersReachable: r?.n ?? 0,
        remindersSent24h: s?.n ?? 0,
        autopayActive: m?.n ?? 0,
        autopay: mandates.map((x) => ({
          pot: `${x.engine}:${x.pot_id}`,
          member: `${x.address.slice(0, 6)}…${x.address.slice(-4)}`,
          lastPaidRound: x.last_paid_cycle,
          lastAttempt: x.last_attempt_at,
          lastError: x.last_error,
        })),
      };
    } catch (err) {
      activity = { error: (err as Error).message.split("\n")[0] };
    }
  }

  const missing = [
    !config.database && "DATABASE_URL",
    !config.email && "RESEND_API_KEY + REMINDER_EMAIL_FROM",
    !config.appUrl && "APP_URL",
    !config.autopay.encryptionKeyValid && "AUTOPAY_KEY_ENCRYPTION_KEY (32 bytes, base64)",
    !config.autopay.bundlerUrl && "AUTOPAY_BUNDLER_URL",
    !config.autopay.paymasterUrl && "AUTOPAY_PAYMASTER_URL",
  ].filter(Boolean);

  return NextResponse.json({ config, activity, missing }, { headers: { "cache-control": "no-store" } });
}
