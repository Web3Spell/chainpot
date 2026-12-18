'use client';

import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { CHAIN } from '@/config/chain';
import { NETWORK, PUBLIC_RPC_URL } from '@/config/network';
import { addRpcUrlOverrideToChain, PrivyProvider, type PrivyClientConfig } from '@privy-io/react-auth';
import { SmartWalletsProvider } from '@privy-io/react-auth/smart-wallets';
import { WagmiProvider as PrivyWagmiProvider, createConfig } from '@privy-io/wagmi';
import { transports } from '@/config/wagmi';
import { PrivyAccountBridge } from '@/lib/aa/privy-account';
import { linkedEvmWallets, selectSessionWallet } from '@/lib/aa/session';
import { WALLET_LIST, parseLoginMethods } from '@/lib/aa/login-methods';

const config = createConfig({ chains: [CHAIN], transports });
const privyChain = PUBLIC_RPC_URL === NETWORK.defaultRpc ? CHAIN : addRpcUrlOverrideToChain(CHAIN, PUBLIC_RPC_URL);
const restoreSessionWallet: NonNullable<React.ComponentProps<typeof PrivyWagmiProvider>['setActiveWalletForWagmi']> = ({ wallets, user }) => {
  const { current, connections } = config.state;
  const activeAddress = current ? connections.get(current)?.accounts[0] : undefined;
  // Privy's default wagmi restore depends on cached connector state. Resolve it from the
  // authenticated user's live wallets so reopened browsers can recover the same signer.
  return selectSessionWallet(wallets, linkedEvmWallets(user), activeAddress, user?.wallet?.address);
};

// Gas sponsorship (paymaster) and the bundler are configured per network in the Privy dashboard;
// see docs/FRONTEND_UX_AA_PLAN.md → "Gas + signing setup".
const privyConfig: PrivyClientConfig = {
  loginMethods: parseLoginMethods(process.env.NEXT_PUBLIC_PRIVY_LOGIN_METHODS),
  appearance: {
    walletList: [...WALLET_LIST],
    theme: 'light',
    accentColor: '#4F46E5',
    logo: '/images/logo-black.svg',
    landingHeader: 'Sign in to ChainPot',
    loginMessage: 'Email sign-in has free network fees. Your own wallet pays a tiny Base fee unless it supports sponsored transactions.',
    walletChainType: 'ethereum-only',
    showWalletLoginFirst: false,
  },
  intl: { defaultCountry: 'IN' },
  legal: { termsAndConditionsUrl: '/terms', privacyPolicyUrl: '/privacy' },
  // Every phone/email/social login gets an embedded signer that owns a smart wallet.
  embeddedWallets: { ethereum: { createOnLogin: 'users-without-wallets' }, showWalletUIs: false },
  defaultChain: privyChain,
  supportedChains: [privyChain],
};

export default function PrivyProviders({ appId, queryClient, children }: { appId: string; queryClient: QueryClient; children: React.ReactNode }) {
  return (
    <PrivyProvider appId={appId} config={privyConfig}>
      <SmartWalletsProvider>
        <QueryClientProvider client={queryClient}>
          <PrivyWagmiProvider config={config} setActiveWalletForWagmi={restoreSessionWallet}>
            <PrivyAccountBridge>{children}</PrivyAccountBridge>
          </PrivyWagmiProvider>
        </QueryClientProvider>
      </SmartWalletsProvider>
    </PrivyProvider>
  );
}
