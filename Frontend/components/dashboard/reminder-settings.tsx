'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useChainPotAccount } from '@/lib/aa/account';
import { useCurrency } from '@/providers/currency-provider';

type Channel = 'email' | 'sms' | 'whatsapp';
type PrefKey = 'payment_due' | 'round_started' | 'bidding_open' | 'you_received' | 'missed';

interface Profile {
  country: string | null;
  contacts: { email?: string; phone?: string };
  channels: Record<Channel, boolean>;
  prefs: Record<PrefKey, boolean>;
}

const PREF_LABEL: Record<PrefKey, string> = {
  payment_due: 'Payment due soon (2 days, 24 hours and 2 hours before)',
  round_started: 'A new round has started',
  bidding_open: 'Bidding is open (Business ROSCAs)',
  you_received: 'You received the pot',
  missed: 'A payment was missed',
};

/**
 * Where and when ChainPot reminds you. Contacts are the phone/email you signed in with (verified by
 * Privy); the server never accepts a contact typed in here. Members who signed in with a wallet can add
 * and verify an email (or phone) through Privy, which then shows up here.
 */
export function ReminderSettings({ isDarkMode }: { isDarkMode: boolean }) {
  const account = useChainPotAccount();
  const { country } = useCurrency();
  const queryClient = useQueryClient();
  const enabled = account.isConnected && !!account.getIdentityToken;

  const authed = async (init?: RequestInit) => {
    const token = await account.getIdentityToken?.();
    if (!token) throw new Error('Please sign in again.');
    const res = await fetch('/api/profile', { ...init, headers: { ...init?.headers, 'privy-id-token': token, 'content-type': 'application/json' } });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? `error ${res.status}`);
    return body as Profile;
  };

  const profile = useQuery({ queryKey: ['profile', account.address], queryFn: () => authed(), enabled, refetchInterval: false, retry: 1 });
  // Edits on top of the loaded profile; until the user changes something, show what's saved.
  const [edited, setDraft] = useState<Pick<Profile, 'channels' | 'prefs'> | null>(null);
  const draft = edited ?? (profile.data ? { channels: profile.data.channels, prefs: profile.data.prefs } : null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);


  if (!enabled) return null;

  const card = `border-3 border-cp-line rounded-3xl p-6 ${isDarkMode ? 'bg-white/5 text-white' : 'bg-white text-black'}`;
  const muted = isDarkMode ? 'text-white/60' : 'text-black/60';

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setMessage(null);
    try {
      const saved = await authed({ method: 'PUT', body: JSON.stringify({ ...draft, country: country?.code }) });
      queryClient.setQueryData(['profile', account.address], saved);
      setMessage('Saved ✓');
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const phone = account.contacts?.phone;
  const email = account.contacts?.email;
  const canAdd = (kind: 'email' | 'phone') => !!account.addContact && !!account.addableContacts?.includes(kind);
  const channelRows: { key: Channel; label: string; available: boolean; add?: 'email' | 'phone' }[] = [
    { key: 'email', label: email ? `Email to ${email}` : 'Email (add an email to enable)', available: !!email, add: !email && canAdd('email') ? 'email' : undefined },
    { key: 'whatsapp', label: phone ? `WhatsApp to ${phone}` : 'WhatsApp (add a phone number to enable)', available: !!phone, add: !phone && canAdd('phone') ? 'phone' : undefined },
    { key: 'sms', label: phone ? `SMS to ${phone}` : 'SMS (add a phone number to enable)', available: !!phone },
  ];

  return (
    <section className="py-8">
      <div className={card}>
        <h2 className="text-2xl font-bold mb-1">Reminders</h2>
        <p className={`text-sm mb-5 ${muted}`}>Missing a payment deadline costs you your place in a pot. Let us remind you.</p>
        {profile.isLoading || !draft ? (
          profile.isError ? <p className="text-sm text-cp-danger">{(profile.error as Error).message}</p> : <div className="h-24 animate-pulse bg-black/10 rounded-xl" />
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              <fieldset>
                <legend className="text-sm font-bold mb-2">Send to</legend>
                {channelRows.map((c) => (
                  <div key={c.key} className="flex flex-wrap items-center gap-x-3 py-1">
                    <label className={`flex items-center gap-2 text-sm ${c.available ? '' : 'opacity-50'}`}>
                      <input
                        type="checkbox"
                        disabled={!c.available}
                        checked={draft.channels[c.key] && c.available}
                        onChange={(e) => setDraft({ ...draft, channels: { ...draft.channels, [c.key]: e.target.checked } })}
                      />
                      {c.label}
                    </label>
                    {c.add && (
                      <button type="button" onClick={() => account.addContact?.(c.add!)} className="text-sm font-bold text-cp-accent underline underline-offset-4">
                        {c.add === 'email' ? 'Add email' : 'Add phone'}
                      </button>
                    )}
                  </div>
                ))}
                {!email && !phone && <p className={`text-xs mt-2 ${muted}`}>We send a code to confirm it’s yours. We only use it for ChainPot reminders.</p>}
              </fieldset>
              <fieldset>
                <legend className="text-sm font-bold mb-2">Remind me when</legend>
                {(Object.keys(PREF_LABEL) as PrefKey[]).map((k) => (
                  <label key={k} className="flex items-center gap-2 text-sm py-1">
                    <input type="checkbox" checked={draft.prefs[k]} onChange={(e) => setDraft({ ...draft, prefs: { ...draft.prefs, [k]: e.target.checked } })} />
                    {PREF_LABEL[k]}
                  </label>
                ))}
              </fieldset>
            </div>
            <div className="flex items-center gap-4 mt-5">
              <button onClick={save} disabled={saving} className={`px-6 py-3 rounded-full font-bold disabled:opacity-50 bg-cp-ink text-cp-ink-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cp-accent focus-visible:ring-offset-2`}>
                {saving ? 'Saving…' : 'Save reminders'}
              </button>
              {message && <span className={`text-sm ${message.startsWith('Saved') ? 'text-cp-success' : 'text-cp-danger'}`}>{message}</span>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
