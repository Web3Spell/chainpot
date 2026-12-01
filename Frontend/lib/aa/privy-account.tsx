'use client';

// Privy-only half of the account layer. Imported solely from providers/PrivyProviders (client-only),
// so no Privy code reaches server rendering.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAccount } from 'wagmi';
import { getIdentityToken, useConnectWallet, useLinkAccount, useMfaEnrollment, usePrivy, useUser, useWallets } from '@privy-io/react-auth';
import { useQueryClient } from '@tanstack/react-query';
import { useSmartWallets } from '@privy-io/react-auth/smart-wallets';
import { useSetActiveWallet } from '@privy-io/wagmi';
import { useGrantAutopay } from './privy-autopay';
import { clearIdentityToken, sharedIdentityToken } from './identity-token';
import { AccountContext, SPONSORED, encodeCall, useEoaSendCalls, useOwnWalletSponsored, type ChainPotAccount, type ContractCall } from './account';
import { accountAccess, linkedEvmWallets } from './session';
import { WALLET_LIST, parseLoginMethods } from './login-methods';

const LOGIN_METHODS = parseLoginMethods(process.env.NEXT_PUBLIC_PRIVY_LOGIN_METHODS);
const ADDABLE: ('email' | 'phone')[] = LOGIN_METHODS.includes('sms') ? ['email', 'phone'] : ['email'];

// ---- Smart-account mode (Privy) ----

export function PrivyAccountBridge({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { ready: walletsReady, wallets } = useWallets();
  const { setActiveWallet } = useSetActiveWallet();
  const { connectWallet } = useConnectWallet();
  const { client } = useSmartWallets();
  const { showMfaEnrollmentModal } = useMfaEnrollment();
  // Users who sign in with their own wallet through Privy have no smart wallet; they act as an EOA.
  const { address: wagmiAddress, status } = useAccount();
  const eoaSend = useEoaSendCalls();

  const linkedExternalWallets = linkedEvmWallets(user).filter((wallet) => wallet.walletClientType !== 'privy');
  const externalAddress = status === 'connected' && linkedExternalWallets.some(
    (wallet) => wallet.address.toLowerCase() === wagmiAddress?.toLowerCase(),
  ) ? wagmiAddress : undefined;
  const linkedExternal = linkedExternalWallets[0]?.address;
  const hasExternalWallet = linkedExternalWallets.length > 0;
  // Returning Rabby/MetaMask users: once the extension exposes the linked address again, hand it to wagmi
  // ourselves instead of waiting for a cached connector that a reopened browser may not have.
  const liveLinkedWallet = wallets.find((w) => linkedExternalWallets.some((l) => l.address.toLowerCase() === w.address.toLowerCase()));
  useEffect(() => {
    if (authenticated && !user?.smartWallet && status === 'disconnected' && liveLinkedWallet) void setActiveWallet(liveLinkedWallet).catch(() => {});
  }, [authenticated, user?.smartWallet, status, liveLinkedWallet, setActiveWallet]);
  // Extensions can take a few seconds to unlock and announce themselves; don't flash "reconnect" meanwhile.
  const [graceOver, setGraceOver] = useState(false);
  useEffect(() => {
    if (!walletsReady) return;
    const t = setTimeout(() => setGraceOver(true), 4000);
    return () => clearTimeout(t);
  }, [walletsReady]);
  const smartAddress = (authenticated ? user?.smartWallet?.address ?? client?.account?.address : undefined) as `0x${string}` | undefined;
  const isSmart = !!smartAddress;
  const ownWalletSponsored = useOwnWalletSponsored(!isSmart && !!externalAddress);
  const address = authenticated ? smartAddress ?? externalAddress : undefined;
  const access = accountAccess({
    authReady: ready, authenticated, address, walletsReady,
    reconnecting: status === 'connecting' || status === 'reconnecting' || (hasExternalWallet && !graceOver),
    hasExternalWallet,
  });
  const signIn = useCallback(() => {
    if (access === 'signed-out') login();
  }, [access, login]);
  const reconnectWallet = useCallback(() => {
    if (access !== 'reconnect') return;
    const linked = linkedExternal;
    connectWallet({
      walletChainType: 'ethereum-only',
      // Only the wallets installed in this browser (+ WalletConnect), not Privy's whole directory.
      walletList: [...WALLET_LIST],
      description: linked
        ? `Unlock or reconnect the wallet you signed in with (${linked.slice(0, 6)}…${linked.slice(-4)}).`
        : 'Unlock or reconnect the wallet you signed in with.',
    });
  }, [access, connectWallet, linkedExternal]);
  const grantAutopay = useGrantAutopay(smartAddress);
  const label = user?.email?.address ?? user?.phone?.number ?? user?.google?.email ?? undefined;
  const passkeyProtected = !!user?.mfaMethods?.includes('passkey');
  // One shared token per user instead of one Privy call per API request (see identity-token.ts).
  const userId = user?.id;
  // Keyed by wallet too: a new account's first token can predate its smart wallet (see identity-token.ts).
  const { refreshUser } = useUser();
  // Linking a verified email/phone (Privy sends the code) puts it in the identity token, which is where
  // the server reads reminder contacts from. Drop the cached token so the next call carries it.
  const queryClient = useQueryClient();
  const { linkEmail, linkPhone } = useLinkAccount({
    onSuccess: async () => {
      await refreshUser().catch(() => undefined);
      clearIdentityToken();
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
  const addContact = useCallback((kind: 'email' | 'phone') => (kind === 'email' ? linkEmail() : linkPhone()), [linkEmail, linkPhone]);
  const identityToken = useCallback(
    () => (userId ? sharedIdentityToken(getIdentityToken, userId, Date.now, { wallet: smartAddress, refresh: refreshUser }) : Promise.resolve(null)),
    [userId, smartAddress, refreshUser],
  );
  const signOut = useCallback(() => {
    clearIdentityToken();
    void logout();
  }, [logout]);

  const smartSend = useCallback(
    async (calls: ContractCall[]) => {
      if (!client) throw new Error('Your account is still being set up. Try again in a moment.');
      // Our own confirmation sheet already showed a plain-language summary, so Privy's wallet UI is off.
      return client.sendTransaction(
        { calls: calls.map((c) => ({ ...encodeCall(c), value: BigInt(0) })) },
        { uiOptions: { showWalletUIs: false } },
      );
    },
    [client],
  );

  const value = useMemo<ChainPotAccount>(
    () => ({
      mode: isSmart ? 'smart' : 'eoa',
      ready: access !== 'loading',
      isConnected: access === 'connected',
      access,
      address,
      label,
      sponsored: isSmart ? SPONSORED : ownWalletSponsored,
      passkeyProtected: isSmart && passkeyProtected,
      login: signIn,
      reconnectWallet: access === 'reconnect' ? reconnectWallet : undefined,
      logout: signOut,
      enrollPasskey: isSmart ? showMfaEnrollmentModal : undefined,
      contacts: { email: user?.email?.address, phone: user?.phone?.number },
      addContact,
      addableContacts: ADDABLE,
      getIdentityToken: identityToken,
      grantAutopay: isSmart ? grantAutopay : undefined,
      sendCalls: isSmart ? smartSend : eoaSend,
    }),
    [isSmart, ownWalletSponsored, access, address, label, passkeyProtected, signIn, reconnectWallet, signOut, showMfaEnrollmentModal, smartSend, eoaSend, user?.email?.address, user?.phone?.number, grantAutopay, identityToken, addContact],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

