'use client';

import { useState } from 'react';
import { ArrowUpRight, Copy, ShieldCheck, ShieldAlert, Trophy, Repeat, CalendarDays, Wallet } from 'lucide-react';
import { Navbar } from '@/components/dashboard/navbar';
import { BalanceCard } from '@/components/home/balance-card';
import { ReminderSettings } from '@/components/dashboard/reminder-settings';
import { MyActivities } from '@/components/dashboard/my-activities';
import { Card, Skeleton } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Money } from '@/components/money';
import { useTheme } from '@/providers/theme-provider';
import { useChainPotAccount } from '@/lib/aa/account';
import { useDefaultCount, useGetMemberProfile, useIsBlacklisted } from '@/hooks/useMemberRegistry';
import { NETWORK, explorerAddress } from '@/config/network';

// Mirrors MemberRegistryV4 (audited constants).
const START = 100;
const JOIN_MIN = 50;
const CREATE_MIN = 75;
const MAX_DEFAULTS = 2;
const RULES: [string, string][] = [
  ['+2', 'every round you pay on time'],
  ['+10', 'when you receive the pot'],
  ['+1', 'your first bid in a round (bidding circles)'],
  ['−5', 'leaving a circle before it starts'],
  ['−25', 'missing a payment (and you lose your place)'],
];

type Profile = readonly [boolean, bigint, bigint, bigint, bigint, bigint, bigint];

function standing(score: number, blocked: boolean) {
  if (blocked) return { label: 'Blocked', tone: 'danger' as const, text: 'You missed payments in two circles, so you can’t join or start new ones.' };
  if (score < JOIN_MIN) return { label: 'Restricted', tone: 'danger' as const, text: `You need ${JOIN_MIN}+ to join circles. Pay your current rounds on time to recover.` };
  if (score < CREATE_MIN) return { label: 'Can join, can’t start', tone: 'warn' as const, text: `You need ${CREATE_MIN}+ to start a circle. Each on-time payment adds 2.` };
  return { label: 'Good standing', tone: 'success' as const, text: 'You can join and start circles.' };
}

function ReputationCard({ address }: { address: `0x${string}` }) {
  const { data, isLoading } = useGetMemberProfile(address);
  const { data: defaults } = useDefaultCount(address);
  const { data: blacklisted } = useIsBlacklisted(address);
  const p = data as Profile | undefined;

  if (isLoading) return <Card className="p-6"><Skeleton className="h-40 w-full" /></Card>;

  const registered = !!p?.[0];
  const score = registered ? Number(p![1]) : START;
  const missed = Number((defaults as bigint | undefined) ?? BigInt(0));
  const s = standing(score, !!blacklisted);
  const toneText = { success: 'text-cp-success', warn: 'text-cp-warn', danger: 'text-cp-danger' }[s.tone];
  const toneBg = { success: 'bg-cp-success-soft', warn: 'bg-cp-warn-soft', danger: 'bg-cp-danger-soft' }[s.tone];
  // Meter: 0 → 150 covers every realistic score; marks at the join/start thresholds.
  const pct = Math.max(0, Math.min(100, (score / 150) * 100));

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-cp-muted">Reputation</p>
          <p className="mt-1 text-5xl font-black tabular-nums">{score}</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${toneBg} ${toneText}`}>
          {s.tone === 'success' ? <ShieldCheck className="h-4 w-4" aria-hidden="true" /> : <ShieldAlert className="h-4 w-4" aria-hidden="true" />}
          {s.label}
        </span>
      </div>

      <div className="relative mt-5 h-3 rounded-full bg-cp-surface-muted" role="meter" aria-valuemin={0} aria-valuemax={150} aria-valuenow={score} aria-label="Reputation score">
        <div className={`h-3 rounded-full ${s.tone === 'success' ? 'bg-cp-success' : s.tone === 'warn' ? 'bg-cp-warn' : 'bg-cp-danger'}`} style={{ width: `${pct}%` }} />
        {[JOIN_MIN, CREATE_MIN].map((m) => (
          <span key={m} className="absolute top-[-4px] h-5 w-0.5 bg-cp-ink/40" style={{ left: `${(m / 150) * 100}%` }} aria-hidden="true" />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-semibold text-cp-muted">
        <span>0</span>
        <span>join {JOIN_MIN} · start {CREATE_MIN}</span>
        <span>150</span>
      </div>

      <p className="mt-4 text-sm text-cp-muted">{s.text}</p>
      <p className="mt-2 text-sm">
        <span className="font-bold">Missed payments:</span>{' '}
        <span className={missed > 0 ? 'font-bold text-cp-danger' : 'text-cp-muted'}>{missed} of {MAX_DEFAULTS}</span>
        {missed === 1 && <span className="text-cp-muted"> · one more and you’re blocked from new circles</span>}
      </p>
      {!registered && <p className="mt-2 text-xs text-cp-muted">Your on-chain record starts with your first circle. Everyone starts at {START}.</p>}

      <details className="mt-4 rounded-2xl bg-cp-surface-muted p-4 text-sm [&_summary::-webkit-details-marker]:hidden">
        <summary className="cursor-pointer list-none font-bold">How reputation works</summary>
        <ul className="mt-3 space-y-1.5">
          {RULES.map(([delta, what]) => (
            <li key={what} className="flex gap-3">
              <span className={`w-9 shrink-0 font-black tabular-nums ${delta.startsWith('+') ? 'text-cp-success' : 'text-cp-danger'}`}>{delta}</span>
              <span className="text-cp-muted">{what}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-cp-muted">Recorded by the ChainPot contracts on {NETWORK.label}; nobody can edit it, including us.</p>
      </details>
    </Card>
  );
}

function StatsCard({ address }: { address: `0x${string}` }) {
  const { data } = useGetMemberProfile(address);
  const p = data as Profile | undefined;
  const since = p?.[0] && p[5] > BigInt(0) ? new Date(Number(p[5]) * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
  const items = [
    { icon: Repeat, label: 'Rounds paid', value: p ? String(p[2]) : '—' },
    { icon: Trophy, label: 'Times you received', value: p ? String(p[3]) : '—' },
    { icon: Wallet, label: 'Total put in', value: p ? <Money usdc={p[4]} /> : '—' },
    { icon: CalendarDays, label: 'Member since', value: since },
  ];
  return (
    <Card className="p-6">
      <p className="text-sm font-bold text-cp-muted">Your record</p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-2xl bg-cp-surface-muted p-4">
            <dt className="flex items-center gap-1.5 text-xs font-bold text-cp-muted"><Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}</dt>
            <dd className="mt-1 text-xl font-black">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function AddressCard({ address }: { address: `0x${string}` }) {
  const account = useChainPotAccount();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Your ChainPot account address', address);
    }
  };
  return (
    <Card className="p-6">
      <p className="text-sm font-bold text-cp-muted">{account.mode === 'smart' ? 'Your ChainPot account' : 'Your connected wallet'}</p>
      {account.label && <p className="mt-1 font-bold">{account.label}</p>}
      <p className="mt-2 break-all font-mono text-sm">{address}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}><Copy className="h-4 w-4" aria-hidden="true" /> {copied ? 'Copied' : 'Copy address'}</Button>
        <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-bold text-cp-accent underline underline-offset-4">
          View on Basescan <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
      {account.mode === 'smart' && (
        <p className="mt-4 rounded-xl bg-cp-surface-muted px-3 py-2 text-xs text-cp-muted">
          This is a smart account on {NETWORK.label}: your money lives at this address, not in the sign-in key behind it.
          Importing that key into MetaMask won’t show this balance. Use <span className="font-bold text-cp-ink">Send</span> to move money out.
          Receive USDC by sharing this address, on {NETWORK.label} only.
        </p>
      )}
    </Card>
  );
}

export default function AccountPage() {
  const { isDarkMode } = useTheme();
  const account = useChainPotAccount();

  return (
    <main className={`min-h-screen bg-cp-page text-cp-ink transition-colors duration-300 ${isDarkMode ? '' : 'bg-gradient-to-br from-purple-100 via-purple-50 to-purple-200'}`}>
      <Navbar isDarkMode={isDarkMode} />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 md:px-12">
        <header>
          <h1 className="text-4xl font-black md:text-5xl">Your account</h1>
          <p className="mt-1 text-cp-muted">Your money, your standing, and how we remind you.</p>
        </header>

        {!account.isConnected || !account.address ? (
          <Card className="p-8 text-center">
            <p className="text-lg font-bold">Sign in to see your account.</p>
            <Button className="mt-4" size="lg" onClick={account.login}>Sign in</Button>
          </Card>
        ) : (
          <>
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <div className="space-y-6">
                <BalanceCard />
                <AddressCard address={account.address} />
              </div>
              <div className="space-y-6">
                <ReputationCard address={account.address} />
                <StatsCard address={account.address} />
              </div>
            </div>
            <ReminderSettings isDarkMode={isDarkMode} />
            <MyActivities isDarkMode={isDarkMode} />
          </>
        )}
      </div>
    </main>
  );
}
