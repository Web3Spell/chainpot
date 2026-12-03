'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Navbar } from '@/components/dashboard/navbar';
import { useTheme } from '@/providers/theme-provider';
import { clashDisplaySemibold } from '@/app/ui/fonts';

// Mainnet contracts (Base, chainId 8453), owned by the ChainPot Safe.
const CONTRACTS: [string, string][] = [
  ['CircleEngineV4 (fair draw)', '0xE6F857BA235B9a1460322adB75Cb7A76D385568c'],
  ['AuctionEngineV4 (bidding)', '0x0F67D2B6cFa3fA0E143874104A0D803137F48499'],
  ['VaultV4', '0x6d1d2cF9BA316181a4d1BE21C3D785d4dE2FA3E6'],
  ['CompoundIntegratorV4', '0x5ea4241d1fd99B83b15826c8A88d01008d233007'],
  ['MemberRegistryV4', '0xb35737D20D2009cBb8C38DEDf38F9960507734bC'],
  ['VRFProviderV4', '0x78CC6E0AaFb256233d18459AC2E248C3303ceC8C'],
  ['USDC (Circle)', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'],
];

const Table = ({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) => (
  <div className="-mx-2 overflow-x-auto px-2">
    <table className="w-full min-w-[520px] border-collapse text-left text-sm">
      <thead>
        <tr>{head.map((h) => <th key={h} className="border-b-2 border-cp-line px-3 py-2 font-black text-cp-ink">{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-cp-line-soft align-top">
            {r.map((c, j) => <td key={j} className={`px-3 py-2.5 ${j === 0 ? 'font-bold text-cp-ink' : ''}`}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** The architecture drawing from the whitepaper, in the site's colours (light and dark). */
function Architecture() {
  const W = 200, H = 56;
  const box = (cx: number, cy: number, name: string, body: string, main = false) => (
    <g key={name}>
      <rect x={cx - W / 2} y={cy - H / 2} width={W} height={H} rx="12" className={main ? 'fill-cp-accent-soft stroke-cp-accent' : 'fill-cp-surface stroke-cp-ink/40'} strokeWidth={main ? 2.5 : 1.5} />
      <text x={cx} y={cy - 4} textAnchor="middle" className="fill-cp-ink" fontSize="14" fontWeight="800">{name}</text>
      <text x={cx} y={cy + 14} textAnchor="middle" className={main ? 'fill-cp-ink' : 'fill-cp-muted'} fontSize="12">{body}</text>
    </g>
  );
  const lines = ['M290 90H470', 'M500 118V145H250V172', 'M560 118V172', 'M200 228V260H130V292', 'M320 228V292', 'M440 228V292', 'M580 228V260H630V292', 'M440 348V380H630V412'];
  const both = ['M130 348V412', 'M380 348V412'];
  return (
    <figure className="mt-2">
      <svg viewBox="0 0 760 480" role="img" aria-label="Money moves only through the contracts, never through a person" className="w-full">
        <defs>
          <marker id="wp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" className="fill-cp-muted" />
          </marker>
        </defs>
        <g fill="none" className="stroke-cp-muted" strokeWidth="1.5">
          {lines.map((d) => <path key={d} d={d} markerEnd="url(#wp-arrow)" />)}
          {both.map((d) => <path key={d} d={d} markerStart="url(#wp-arrow)" markerEnd="url(#wp-arrow)" />)}
        </g>
        {box(190, 90, 'Members', 'email account or own wallet')}
        {box(570, 90, 'ChainPot app', 'Privy sign-in, gas sponsored')}
        {box(250, 200, 'CircleEngine', 'fair draw circles')}
        {box(510, 200, 'AuctionEngine', 'bidding circles')}
        {box(130, 320, 'VRFProvider', 'requests random numbers')}
        {box(380, 320, 'Vault', 'holds every member’s USDC', true)}
        {box(630, 320, 'MemberRegistry', 'reputation, both engines')}
        {box(130, 440, 'Chainlink VRF v2.5', 'verifiable randomness')}
        {box(380, 440, 'Compound III', 'interest on waiting USDC')}
        {box(630, 440, 'Safety Module', '20% of interest earned')}
      </svg>
      <figcaption className="mt-3 text-sm text-cp-muted">
        The app only prepares transactions; members sign them. The two engines run the circle rules, the Vault is the only contract
        that holds money, and the registry keeps every member’s record. All six contracts are owned by a multi-signature Safe.
      </figcaption>
    </figure>
  );
}

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: 'problem',
    title: 'The problem: a great idea held together by trust',
    body: (
      <>
        <p>
          Savings circles are older than banks. Families, friends, coworkers and traders use them everywhere: committees and kitties in
          South Asia, susus in West Africa, tandas in Mexico, paluwagans in the Philippines, hui in China, tontines across the world. They
          work because they solve two problems at once: they make people save, and they give someone a lump sum early without a loan.
        </p>
        <p>They fail for the same reason every time. The whole system runs on one person’s notebook and everyone’s goodwill.</p>
        <ul>
          <li><strong>Someone stops paying.</strong> A member who has already received the pot walks away, and everyone after them loses.</li>
          <li><strong>The organiser holds the cash.</strong> One person keeps the money between rounds, and nobody can check it.</li>
          <li><strong>The draw is a black box.</strong> Nobody can prove who got picked, or why.</li>
          <li><strong>Idle money earns nothing.</strong> Cash waits in an envelope or a current account for weeks.</li>
          <li><strong>It doesn’t travel.</strong> A circle stops at the edge of a town, a family group chat or a country.</li>
        </ul>
        <p>ChainPot keeps everything people love about savings circles and removes the single point of trust.</p>
      </>
    ),
  },
  {
    id: 'how',
    title: 'How ChainPot works',
    body: (
      <>
        <p>A circle takes about a minute to set up and runs itself after that. Every step below is one tap in the app.</p>
        <ol className="space-y-1.5 [&>li]:ml-5 [&>li]:list-decimal [&>li]:pl-1">
          <li><strong>Start a circle.</strong> The organiser picks a name, the amount per round (from 1 USDC), how often rounds happen, the number of seats, and how each round’s receiver is chosen: a fair draw or bidding.</li>
          <li><strong>Invite your people.</strong> ChainPot creates one link to drop into a group chat. Only invited addresses can join: the invite list is sealed into the contract as a Merkle root.</li>
          <li><strong>Join and start.</strong> Members sign in and take their seat; the organiser starts the circle once it is full. Nothing is charged until the first round opens.</li>
          <li><strong>Pay each round.</strong> Each member pays the agreed amount before the deadline. The app shows the exact amount, the time left, and who has paid.</li>
          <li><strong>Pick the receiver.</strong> When payments close, the round’s receiver is chosen by a verifiable random draw or by the lowest bid.</li>
          <li><strong>Get paid.</strong> The pot, plus any interest it earned, is credited to the receiver. One tap moves it to their balance, and from there to any wallet or exchange.</li>
          <li><strong>Repeat until everyone has had a turn.</strong> Each member receives the pot exactly once. When the last round pays out, the circle closes.</li>
        </ol>
      </>
    ),
  },
  {
    id: 'engines',
    title: 'Two ways to decide who gets the pot',
    body: (
      <>
        <p>Every circle picks one of two engines when it is created. Both pay everyone exactly once; they differ in who goes first.</p>
        <Table
          head={['', 'Fair draw (CircleEngine)', 'Bidding (AuctionEngine)']}
          rows={[
            ['Made for', 'Families, friends, community groups', 'Traders, small businesses, anyone who needs cash early'],
            ['Who gets the pot', 'A random member who has paid and not yet received', 'The member who bids the lowest amount they will accept'],
            ['How it is decided', 'Chainlink VRF v2.5: a random number anyone can verify on-chain', 'A reverse auction that opens after the payment deadline'],
            ['What others get', 'Their share of the round’s interest', 'The bid discount plus interest, shared among members still waiting'],
            ['Rules that stop games', 'The draw runs only once two or more members have paid; with one payer, that member receives directly', 'Each new bid must be at least 2% lower; bids never exceed what was collected'],
          ]}
        />
        <p>
          <strong>The fair draw.</strong> Nobody, including the organiser and the ChainPot team, can choose or predict the receiver. The
          random number comes from Chainlink with a cryptographic proof, the contract stores it, and anyone can finish the draw in an
          ordinary transaction. Every result can be checked on Basescan.
        </p>
        <p>
          <strong>Bidding.</strong> Bidding turns the circle into a fair credit market. A member who needs money now bids the amount they
          would accept, say 90 USDC of a 100 USDC pot. The lowest bid wins, and the 10 USDC difference is shared among the members still
          waiting: patient members are paid for lending to the impatient one.
        </p>
      </>
    ),
  },
  {
    id: 'money',
    title: 'Where the money sits, and the interest it earns',
    body: (
      <>
        <p>Members’ money never sits with a person. It goes from each member’s account straight into the ChainPot Vault, a contract that only the circle’s rules can move money out of.</p>
        <ul>
          <li><strong>Held in USDC on Base.</strong> Every amount is a dollar stablecoin, shown in the member’s own currency in the app.</li>
          <li><strong>Earning while it waits.</strong> Between deposit and payout, the Vault supplies the round’s money to Compound III (cUSDCv3) on Base. ChainPot is supported by Compound.</li>
          <li><strong>Interest shared by time.</strong> Each member’s share of the interest is time-weighted: money deposited earlier earns more. If a round earns nothing measurable, the net interest is split equally.</li>
          <li><strong>A safety module, not a fee on deposits.</strong> ChainPot takes no cut of contributions or payouts. 20% of the interest earned goes to the ChainPot Safety Module, a protocol-owned reserve meant to backstop members; the other 80% goes to members.</li>
          <li><strong>Pull payments.</strong> Winnings are credited to a member’s claimable balance and moved out with one tap, so a payout can never fail because of someone else’s account.</li>
        </ul>
        <p>The Vault’s accounting has a hard rule checked in tests: after every circle settles, no backing is left stranded. Every unit of USDC that went in is either paid out or claimable.</p>
      </>
    ),
  },
  {
    id: 'reputation',
    title: 'Reputation: the rules that keep everyone honest',
    body: (
      <>
        <p>
          ChainPot needs no collateral, so it replaces the social pressure of a village circle with an on-chain record that follows each
          member from circle to circle. Everyone starts at 100. The score is written by the contracts; nobody, including ChainPot, can edit it.
        </p>
        <Table
          head={['Event', 'Score change']}
          rows={[
            ['Pay a round on time', '+2'],
            ['Receive the pot', '+10'],
            ['First bid in a round (bidding circles)', '+1'],
            ['Leave a circle before it starts', '−5'],
            ['Miss a payment', '−25, and the member loses their place in that circle'],
          ]}
        />
        <ul>
          <li><strong>50 or more</strong> to join a circle, <strong>75 or more</strong> to start one.</li>
          <li><strong>Two missed payments</strong> and an address is blocked from joining or starting circles.</li>
          <li>A member who misses a deadline is marked as defaulted on-chain; the circle carries on with everyone who paid.</li>
        </ul>
        <p>Because the history is public and portable, a good record becomes an asset. A member with a long run of on-time payments is someone any group can safely invite.</p>
      </>
    ),
  },
  {
    id: 'simple',
    title: 'Built for people who have never touched crypto',
    body: (
      <>
        <p>The people who run savings circles today are parents, shopkeepers and office teams, not crypto natives. ChainPot hides the chain without hiding the guarantees.</p>
        <ul>
          <li><strong>Sign in with an email.</strong> Privy creates an account behind the scenes: no seed phrase, no browser extension. People who already have Rabby, MetaMask or Coinbase Wallet can use those instead.</li>
          <li><strong>No gas fees.</strong> Email accounts are ERC-4337 smart accounts, and ChainPot sponsors their network fees through Coinbase Developer Platform. Own-wallet users get free fees too wherever their wallet supports sponsored transactions.</li>
          <li><strong>Plain-language confirmations.</strong> Every transaction is described in words before it is signed, and the app refuses to sign anything outside ChainPot’s own contracts.</li>
          <li><strong>Your own currency.</strong> Amounts show in USD, naira, pesos or any local currency, settled in USDC underneath.</li>
          <li><strong>Reminders that actually arrive.</strong> Members get email (or SMS and WhatsApp, where enabled) two days, one day and two hours before every deadline.</li>
          <li><strong>Autopay.</strong> A member can let ChainPot pay their rounds automatically. The permission is a session key locked on-chain to one circle and one amount, and it pays as soon as a round opens. It cannot pay anything else, and the member can switch it off at any time.</li>
          <li><strong>Money in, money out.</strong> Add money from any wallet or exchange, or by card and bank in local currency, and send USDC to any address on Base in one step.</li>
          <li><strong>A dashboard for your record.</strong> Balance, payout history, reputation score and missed payments live on one account page.</li>
        </ul>
      </>
    ),
  },
  { id: 'architecture', title: 'Architecture', body: <Architecture /> },
  {
    id: 'security',
    title: 'Security',
    body: (
      <>
        <p>ChainPot V4 is audited by Certora, and the exact audited code is what runs on Base mainnet.</p>
        <ul>
          <li><strong>Audited by Certora.</strong> Certora’s security assessment (July 20 to August 3, 2026) found 18 issues: no critical, 1 high, 1 medium, 10 low and 6 informational. 17 are fixed in the final audited commit; the remaining low finding (L-05, flows can stall if Compound pauses withdrawals) is acknowledged as a dependency on Compound. <a href="/audits/certora-chainpot-security-assessment.pdf" target="_blank" rel="noreferrer">Read the report (PDF)</a>.</li>
          <li><strong>No single key controls the money.</strong> All contracts and the Chainlink subscription are owned by a multi-signature Safe. Admin powers that could redirect funds are timelocked or permanently locked.</li>
          <li><strong>Rigging is ruled out by design.</strong> Draws only start once members have paid, and the random number is stored and finished in a separate step, so a draw cannot be stalled.</li>
          <li><strong>Bidding cannot be gamed.</strong> Bids open only after the payment window, each must undercut the last by 2%, and no bid can exceed what was collected.</li>
          <li><strong>The app cannot overreach.</strong> Smart accounts sign only calls to ChainPot’s contracts and USDC, autopay keys are scoped to one circle and amount, and the server stores no user private keys.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'mainnet',
    title: 'Live on Base mainnet',
    body: (
      <>
        <p>
          ChainPot launched on Base mainnet in December 2026 at <Link href="/">chainpot.app</Link>. It starts as a guarded beta: circles of
          up to 10 members and up to 100 USDC per round, raised as usage proves the system.
        </p>
        <Table
          head={['Contract', 'Address']}
          rows={CONTRACTS.map(([name, addr]) => [
            name,
            <a key={addr} href={`https://basescan.org/address/${addr}`} target="_blank" rel="noreferrer" className="break-all font-mono text-xs">{addr}</a>,
          ])}
        />
        <p>A keeper runs every 10 minutes to open rounds, settle deadlines, run draws and push payouts, but every one of those steps is permissionless: if the keeper stops, any member can press the button themselves.</p>
      </>
    ),
  },
  {
    id: 'risks',
    title: 'Risks, and what comes next',
    body: (
      <>
        <p>ChainPot removes the organiser as a point of trust, but it cannot remove every risk, and members should know them.</p>
        <ul>
          <li><strong>Members can still stop paying.</strong> A member who has received the pot and then defaults loses reputation and is blocked after two misses, but the contracts cannot force repayment. Invite people you know.</li>
          <li><strong>Smart-contract and partner risk.</strong> Audits reduce risk but do not remove it; Compound, Chainlink, Base and USDC are outside ChainPot’s control.</li>
          <li><strong>Interest is variable.</strong> Compound rates move, and some rounds may earn very little. Compound is also a dependency: if it pauses withdrawals, circle payouts wait until it resumes.</li>
          <li><strong>Rules differ by country.</strong> Members are responsible for the laws that apply to them. ChainPot is software, not a bank, and is not financial advice. See the <Link href="/risk">Risk Disclosure</Link>.</li>
        </ul>
        <p>Next on the roadmap: higher beta limits as circles complete, more sign-in options, and more local payment methods for adding money.</p>
      </>
    ),
  },
];

export default function WhitepaperPage() {
  const { isDarkMode } = useTheme();
  return (
    <main className={`min-h-screen bg-cp-page text-cp-ink ${isDarkMode ? '' : 'bg-gradient-to-br from-purple-100 via-purple-50 to-purple-200'}`}>
      <Navbar isDarkMode={isDarkMode} />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:px-12 md:py-16">
        <p className="text-sm font-black uppercase tracking-widest text-cp-accent">Whitepaper · December 2026</p>
        <h1 className={`mt-3 max-w-4xl text-4xl leading-tight sm:text-6xl ${clashDisplaySemibold.className}`}>ChainPot: savings circles you can verify</h1>
        <p className="mt-6 max-w-3xl text-lg leading-relaxed text-cp-muted">
          ChainPot puts the world’s oldest way of saving together on Base. A group agrees an amount, everyone pays in each round, and one
          member takes the whole pot until everyone has had a turn. Smart contracts hold the money and enforce the rules, Chainlink picks
          receivers fairly, idle money earns interest, and members sign in with an email, with no wallet setup and no gas fees.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {['Live on Base mainnet', 'Supported by Compound', 'Audited by Certora', 'Randomness by Chainlink'].map((b, i) => (
            <span key={b} className={`rounded-full px-4 py-2 text-sm font-bold ${i === 0 ? 'bg-cp-success text-white' : 'border-2 border-cp-line bg-cp-surface'}`}>{b}</span>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/pots/create" className="inline-flex min-h-12 items-center rounded-full bg-cp-ink px-7 font-bold text-cp-ink-inverse hover:opacity-90">Start a circle</Link>
          <Link href="/about" className="inline-flex min-h-12 items-center gap-1 rounded-full border-3 border-cp-line px-7 font-bold hover:bg-cp-line-soft">See how it works <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <ol className="sticky top-24 space-y-1 text-sm">
              {SECTIONS.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block rounded-xl px-3 py-1.5 text-cp-muted hover:bg-cp-accent-soft hover:text-cp-ink">{i + 1}. {s.title}</a>
                </li>
              ))}
            </ol>
          </aside>
          <div className="min-w-0 space-y-4">
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 rounded-3xl border-3 border-cp-line bg-cp-surface p-6 sm:p-8">
                <h2 className="text-2xl font-black"><span className="text-cp-accent">{i + 1}.</span> {s.title}</h2>
                <div className="mt-4 space-y-4 text-base leading-relaxed text-cp-muted [&_ul]:space-y-2 [&_ul>li]:ml-5 [&_ul>li]:list-disc [&_ul>li]:pl-1 [&_strong]:text-cp-ink [&_a]:font-semibold [&_a]:text-cp-accent [&_a]:underline-offset-4 hover:[&_a]:underline">
                  {s.body}
                </div>
              </section>
            ))}
            <p className="pt-4 text-center text-sm text-cp-muted">Save together. Trust the code.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
