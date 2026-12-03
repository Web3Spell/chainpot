import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Whitepaper — ChainPot',
  description:
    'How ChainPot works: savings circles on Base with fair Chainlink draws, interest on Compound, on-chain reputation and email sign-in. Supported by Compound, audited by Certora.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
