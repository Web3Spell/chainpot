'use client';

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { isAddress, getAddress, parseUnits } from 'viem';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useChainPotAccount } from '@/lib/aa/account';
import { useUSDCBalance, useUSDCSend } from '@/hooks/useUsdc';
import { CONTRACT_CONFIG } from '@/config/hooksConf';
import { NETWORK, explorerTx } from '@/config/network';
import { Money } from '@/components/money';
import { Button } from '@/components/ui/button';

const CHAINPOT_CONTRACTS = new Set(Object.values(CONTRACT_CONFIG.addresses).map((a) => a.toLowerCase()));

function toUnits(v: string): bigint | undefined {
  if (!/^\d*\.?\d{0,6}$/.test(v) || v === '' || v === '.') return undefined;
  try {
    return parseUnits(v, 6);
  } catch {
    return undefined;
  }
}

const usd = (u: bigint) => (Number(u) / 1e6).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 });

/**
 * Send USDC out of the member's ChainPot account to any address on Base: a friend, another wallet, or
 * an exchange deposit address that accepts USDC on Base. One transfer, signed by the smart account
 * (gas sponsored) or by the member's own wallet.
 */
export function SendMoneySheet({ onClose }: { onClose: () => void }) {
  const account = useChainPotAccount();
  const { data: balance = BigInt(0), refetch } = useUSDCBalance(account.address);
  const send = useUSDCSend();
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'form' | 'review'>('form');

  const units = toUnits(amount);
  const recipient = isAddress(to.trim(), { strict: false }) ? getAddress(to.trim()) : undefined;

  const problem = useMemo(() => {
    if (to.trim() && !recipient) return 'That doesn’t look like a Base address (0x… with 40 characters).';
    if (recipient && account.address && recipient.toLowerCase() === account.address.toLowerCase()) return 'That’s your own ChainPot account.';
    if (recipient && CHAINPOT_CONTRACTS.has(recipient.toLowerCase())) return 'That’s a ChainPot contract. USDC sent there can’t be recovered.';
    if (amount && units === undefined) return 'Enter an amount like 25 or 12.50.';
    if (units !== undefined && units <= BigInt(0)) return 'Enter an amount above zero.';
    if (units !== undefined && units > balance) return 'That’s more than your balance.';
    return undefined;
  }, [to, recipient, account.address, amount, units, balance]);

  const ready = !!recipient && units !== undefined && units > BigInt(0) && !problem;
  const done = send.isConfirmed && !!send.hash;

  const close = () => {
    if (done) void refetch();
    onClose();
  };

  const body = done ? (
    <div className="text-center py-4">
      <CheckCircle2 className="mx-auto h-12 w-12 text-cp-success" aria-hidden="true" />
      <h2 id="send-title" className="mt-3 text-2xl font-black">Sent</h2>
      <p className="mt-2 text-cp-muted">
        {units !== undefined && <>${usd(units)} USDC</>} is on its way to {recipient?.slice(0, 6)}…{recipient?.slice(-4)}.
      </p>
      <a href={explorerTx(send.receipt?.transactionHash ?? send.hash!)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-cp-accent underline underline-offset-4">
        View on Basescan <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
      <Button className="mt-6 w-full" size="lg" onClick={close}>Done</Button>
    </div>
  ) : step === 'review' && ready ? (
    <>
      <h2 id="send-title" className="text-2xl font-black">Check before you send</h2>
      <dl className="mt-5 space-y-3 rounded-2xl bg-cp-surface-muted p-4 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-cp-muted">Amount</dt><dd className="font-black">${usd(units!)} USDC</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-cp-muted">To</dt><dd className="font-mono text-xs break-all text-right">{recipient}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-cp-muted">Network</dt><dd className="font-bold">{NETWORK.label}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-cp-muted">Network fee</dt><dd className="font-bold">{account.mode === 'smart' && account.sponsored ? 'Free (we cover it)' : 'Paid from your wallet'}</dd></div>
      </dl>
      <p className="mt-4 rounded-xl bg-cp-warn-soft px-3 py-2 text-xs font-semibold text-cp-warn">
        Blockchain transfers can’t be reversed. Make sure this address can receive USDC on {NETWORK.label}. If it’s an exchange, choose the {NETWORK.label} network for USDC deposits there.
      </p>
      {send.errorMessage && <p className="mt-3 text-sm font-medium text-cp-danger" role="alert">{send.errorMessage}</p>}
      <div className="mt-5 flex gap-3">
        <Button variant="secondary" onClick={() => setStep('form')} disabled={send.isBusy}>Back</Button>
        <Button className="flex-1" size="lg" onClick={() => send.send(recipient!, units!)} disabled={send.isBusy}>
          {send.isPending ? 'Confirm…' : send.isConfirming ? 'Sending…' : `Send $${usd(units!)}`}
        </Button>
      </div>
    </>
  ) : (
    <>
      <h2 id="send-title" className="text-2xl font-black">Send money</h2>
      <p className="mt-1 text-sm text-cp-muted">Move USDC from ChainPot to another wallet or an exchange, on {NETWORK.label}.</p>

      <label htmlFor="send-to" className="mt-5 block text-sm font-bold">Recipient address</label>
      <input
        id="send-to"
        className="mt-1 w-full rounded-xl border-2 border-cp-line bg-cp-surface px-4 py-3 font-mono text-sm"
        placeholder="0x…"
        autoComplete="off"
        spellCheck={false}
        value={to}
        onChange={(e) => setTo(e.target.value)}
      />

      <div className="mt-4 flex items-end justify-between">
        <label htmlFor="send-amount" className="block text-sm font-bold">Amount (USD)</label>
        <button type="button" className="text-xs font-bold text-cp-accent underline underline-offset-4" onClick={() => setAmount(usd(balance).replace(/,/g, ''))}>
          Max: <Money usdc={balance} />
        </button>
      </div>
      <div className="relative mt-1">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-cp-muted">$</span>
        <input
          id="send-amount"
          className="w-full rounded-xl border-2 border-cp-line bg-cp-surface py-3 pl-8 pr-4 text-lg font-bold"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
        />
      </div>

      {problem && <p className="mt-3 text-sm font-medium text-cp-danger" role="alert">{problem}</p>}

      <Button className="mt-6 w-full" size="lg" disabled={!ready} onClick={() => { send.reset(); setStep('review'); }}>
        Review
      </Button>
    </>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-title"
      onKeyDown={(e) => e.key === 'Escape' && !send.isBusy && close()}
    >
      <div className="relative w-full md:max-w-md bg-cp-surface text-cp-ink rounded-t-3xl md:rounded-3xl border-3 border-cp-line p-6 md:p-8 shadow-2xl">
        {!send.isBusy && (
          <button onClick={close} className="absolute right-4 top-4 h-10 w-10 rounded-full text-xl font-bold hover:bg-cp-line-soft" aria-label="Close">
            ×
          </button>
        )}
        {body}
      </div>
    </div>,
    document.body,
  );
}
