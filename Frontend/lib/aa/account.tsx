'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import { useAccount, useConfig } from 'wagmi';
import { getCapabilities, sendCalls, waitForCallsStatus, waitForTransactionReceipt, writeContract } from 'wagmi/actions';
import { useCapabilities } from 'wagmi';
import { useConnectModal } from '@rainbow-me/rainbowkit';
import { useDisconnect } from 'wagmi';
import { encodeFunctionData, type Abi, type Hex } from 'viem';

/** One contract call. Batches are sent as a single sponsored user operation in smart-account mode. */
export interface ContractCall {
  address: `0x${string}`;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
}

export function encodeCall(call: ContractCall): { to: `0x${string}`; data: Hex } {
  return {
    to: call.address,
    data: encodeFunctionData({ abi: call.abi as Abi, functionName: call.functionName, args: call.args ?? [] }),
  };
}

export const SPONSORED = process.env.NEXT_PUBLIC_GAS_SPONSORED !== 'false';

/**
 * The account ChainPot acts as. In smart-account mode this is the Privy smart wallet — the address
 * that is `msg.sender` on-chain, the one that goes into invite lists and holds USDC — NOT the
 * embedded signer that wagmi reports.
 */
export interface ChainPotAccount {
  mode: 'smart' | 'eoa';
  ready: boolean;
  isConnected: boolean;
  access: ReturnType<typeof import('./session').accountAccess>;
  address?: `0x${string}`;
  /** Email or phone the user signed in with (smart mode only). */
  label?: string;
  /** Gas is paid by the paymaster: smart mode, or an own wallet that supports EIP-5792 paymasterService. */
  sponsored: boolean;
  /** Passkey / Face ID is required to sign (smart mode, once enrolled). */
  passkeyProtected: boolean;
  login: () => void;
  reconnectWallet?: () => void;
  logout: () => void;
  /** Phone / email Privy has verified for this user. */
  contacts?: { email?: string; phone?: string };
  /** Add and verify an email (or phone) for reminders, e.g. for members who signed in with a wallet. */
  addContact?: (kind: 'email' | 'phone') => void;
  /** Which contact kinds addContact can add (phone only when SMS sign-in is switched on). */
  addableContacts?: ('email' | 'phone')[];
  /**
   * Sign the autopay permission for one pot (smart mode, Kernel wallets). Returns the serialized
   * permission — limits + owner signature, no private key — for the server to activate.
   */
  grantAutopay?: (scope: import('./autopay').AutopayScope, sessionKeyAddress: `0x${string}`) => Promise<string>;
  /** Privy identity token for authenticating to ChainPot's own API (smart mode). */
  getIdentityToken?: () => Promise<string | null>;
  /** Opens Privy's enrollment flow for passkey (Face ID / fingerprint) protection. Smart mode only. */
  enrollPasskey?: () => void;
  /** Send calls in order. Returns the hash of the transaction that included the last call. */
  sendCalls: (calls: ContractCall[]) => Promise<Hex>;
}

export const AccountContext = createContext<ChainPotAccount | null>(null);

export function useChainPotAccount(): ChainPotAccount {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useChainPotAccount must be used inside an account provider');
  return ctx;
}

type Capabilities = { paymasterService?: { supported?: boolean }; atomic?: { status?: string } } | undefined;
const sponsorable = (caps: Capabilities) => SPONSORED && !!caps?.paymasterService?.supported;
const userRejected = (err: unknown) => {
  const e = err as { code?: number; name?: string; cause?: { code?: number } };
  return e?.code === 4001 || e?.cause?.code === 4001 || e?.name === 'UserRejectedRequestError';
};

/** True when the connected own-wallet accepts our paymaster (EIP-5792 paymasterService), so fees are free. */
export function useOwnWalletSponsored(enabled: boolean) {
  const { address, chainId } = useAccount();
  const { data } = useCapabilities({ account: address, chainId, query: { enabled: enabled && SPONSORED && !!address, retry: false, staleTime: 300_000 } });
  return enabled && sponsorable(data as Capabilities);
}

/**
 * Own-wallet sends. If the wallet supports EIP-5792 with a paymaster (Coinbase Wallet / Base Account, and
 * newer MetaMask/others), the calls go as one sponsored batch through /api/paymaster: free, and approve+pay
 * in one prompt. Otherwise each call is a normal transaction, mined before the next, and the wallet pays gas.
 */
export function useEoaSendCalls() {
  const config = useConfig();
  return useCallback(
    async (calls: ContractCall[]) => {
      if (SPONSORED && calls.length > 0) {
        const chainId = config.state.chainId;
        const caps = (await getCapabilities(config, { chainId }).catch(() => undefined)) as Capabilities;
        if (sponsorable(caps)) {
          let id: string | undefined;
          try {
            ({ id } = await sendCalls(config, {
              chainId,
              calls: calls.map(encodeCall),
              capabilities: { paymasterService: { url: `${window.location.origin}/api/paymaster` } },
            }));
          } catch (err) {
            // The member said no: stop. Anything else (sponsor refused, wallet quirk) falls back to paying gas.
            if (userRejected(err)) throw err;
          }
          if (id) {
            // Once submitted, never fall back: that could pay twice.
            const result = await waitForCallsStatus(config, { id, timeout: 180_000 });
            const hash = result.receipts?.at(-1)?.transactionHash;
            if (result.status !== 'success' || !hash) throw new Error('The transaction was reverted on-chain.');
            return hash;
          }
        }
      }
      // writeContract keeps the ABI so reverts decode to named errors.
      let hash: Hex | undefined;
      for (const call of calls) {
        hash = await writeContract(config, { address: call.address, abi: call.abi as Abi, functionName: call.functionName, args: call.args ?? [] });
        const receipt = await waitForTransactionReceipt(config, { hash });
        if (receipt.status === 'reverted') throw new Error('The transaction was reverted on-chain.');
      }
      if (!hash) throw new Error('Nothing to send.');
      return hash;
    },
    [config],
  );
}

// ---- Own-wallet mode (RainbowKit / any EOA) ----

export function WalletAccountBridge({ children }: { children: React.ReactNode }) {
  const { address, isConnected, status } = useAccount();
  const { openConnectModal } = useConnectModal();
  const { disconnect } = useDisconnect();
  const sendCalls = useEoaSendCalls();
  const sponsored = useOwnWalletSponsored(isConnected);

  const value = useMemo<ChainPotAccount>(
    () => ({
      mode: 'eoa',
      ready: status !== 'reconnecting' && status !== 'connecting',
      isConnected,
      access: isConnected ? 'connected' : status === 'disconnected' ? 'signed-out' : 'loading',
      address,
      sponsored,
      passkeyProtected: false,
      login: () => openConnectModal?.(),
      logout: () => disconnect(),
      sendCalls,
    }),
    [status, isConnected, address, sponsored, openConnectModal, disconnect, sendCalls],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
