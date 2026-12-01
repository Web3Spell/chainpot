'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { PRIVY_APP_ID } from '@/config/wagmi';
import { useChainPotAccount } from '@/lib/aa/account';
import { shortAddress } from '@/lib/pot';

/**
 * Sign-in control. With Privy it's "Sign in" → the methods in lib/aa/login-methods, and a small menu
 * once signed in (no wallet jargon). Without Privy it's RainbowKit's wallet button.
 */
export function AccountButton({ isDarkMode, compact }: { isDarkMode?: boolean; compact?: boolean }) {
  // RainbowKit's button only exists inside RainbowKitProvider, i.e. when Privy isn't configured.
  if (!PRIVY_APP_ID) return <ConnectButton accountStatus={compact ? 'avatar' : 'full'} chainStatus="icon" showBalance={false} />;
  return <PrivyAccountButton isDarkMode={isDarkMode} />;
}

function PrivyAccountButton({ isDarkMode }: { isDarkMode?: boolean }) {
  const account = useChainPotAccount();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const solid = isDarkMode ? 'bg-white text-black' : 'bg-black text-white';
  if (account.access === 'loading') {
    return <span role="status" className={`px-5 py-2 rounded-full text-sm font-bold opacity-50 ${solid}`}>Restoring…</span>;
  }
  if (account.access === 'signed-out') {
    // A plain button, not <Button>: the shared primary colours fought the navbar's own and left a
    // blank white pill after signing out.
    return (
      <button type="button" onClick={account.login} className={`min-h-11 px-5 rounded-full text-sm font-bold hover:opacity-90 ${solid}`}>
        Sign in
      </button>
    );
  }

  const copy = async () => {
    if (!account.address) return;
    try {
      await navigator.clipboard.writeText(account.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Your ChainPot account address', account.address);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={`px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 max-w-[32vw] sm:max-w-none min-w-0 shrink ${solid}`} aria-haspopup="menu" aria-expanded={open}>
        <span className={`w-2 h-2 rounded-full shrink-0 ${account.isConnected ? 'bg-green-500' : 'bg-amber-500'}`} />
        <span className="truncate">{account.address ? account.label ?? shortAddress(account.address) : account.reconnectWallet ? 'Wallet disconnected' : 'Account setup'}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-72 rounded-2xl bg-white text-black shadow-2xl border border-black/10 p-2 z-50">
          <div className="px-3 py-2 text-xs text-gray-500">
            {account.address
              ? (account.mode === 'smart' ? 'Your ChainPot account' : 'Connected wallet')
              : account.reconnectWallet
                ? 'Reconnect the wallet you used to sign in.'
                : 'Your ChainPot account couldn’t load. Try signing out and back in.'}
            {account.address && <div className="font-mono text-black text-[11px] break-all mt-1">{account.address}</div>}
          </div>
          {account.address && (
            <Link role="menuitem" href="/account" onClick={() => setOpen(false)} className="block w-full text-left px-3 py-2 rounded-xl hover:bg-black/5 text-sm font-bold">
              Your account · balance, send, reputation
            </Link>
          )}
          {account.reconnectWallet && (
            <button role="menuitem" onClick={() => { setOpen(false); account.reconnectWallet?.(); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-black/5 text-sm font-medium">
              Reconnect wallet
            </button>
          )}
          {account.address && <button role="menuitem" onClick={copy} className="w-full text-left px-3 py-2 rounded-xl hover:bg-black/5 text-sm font-medium">
            {copied ? 'Copied ✓' : 'Copy account address (to receive USDC)'}
          </button>}
          {account.enrollPasskey && (
            <button role="menuitem" onClick={() => { setOpen(false); account.enrollPasskey?.(); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-black/5 text-sm font-medium">
              {account.passkeyProtected ? '✓ Protected with Face ID / passkey' : 'Protect payments with Face ID / passkey'}
            </button>
          )}
          <button role="menuitem" onClick={() => { setOpen(false); account.logout(); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-black/5 text-sm font-medium text-red-600">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
