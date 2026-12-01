// Which sign-in options the Privy modal shows. Only list methods that are switched on AND configured in
// the Privy dashboard, otherwise members see a button that errors. Google/Apple need your own OAuth
// credentials in Privy before they work in production, so they're off unless NEXT_PUBLIC_PRIVY_LOGIN_METHODS
// names them.

export const LOGIN_METHODS = ['email', 'sms', 'passkey', 'google', 'apple', 'wallet'] as const;
export type LoginMethodName = (typeof LOGIN_METHODS)[number];
export const DEFAULT_LOGIN_METHODS: LoginMethodName[] = ['email', 'wallet'];

/** Parse "email,sms,wallet" into a known, de-duplicated, non-empty list (falls back to the default). */
export function parseLoginMethods(raw: string | undefined): LoginMethodName[] {
  const picked = (raw ?? '')
    .split(',')
    .map((m) => m.trim().toLowerCase())
    .filter((m): m is LoginMethodName => (LOGIN_METHODS as readonly string[]).includes(m));
  const unique = [...new Set(picked)];
  return unique.length ? unique : DEFAULT_LOGIN_METHODS;
}

// Wallets to offer when signing in or reconnecting: the ones installed in this browser (Rabby, MetaMask,
// …), the big three, and WalletConnect for phone wallets. Not Privy's full 600-wallet directory.
export const WALLET_LIST = ['detected_ethereum_wallets', 'metamask', 'coinbase_wallet', 'rainbow', 'wallet_connect'] as const;
