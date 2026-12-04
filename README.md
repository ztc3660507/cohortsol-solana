# CohortSol — Solana Launchpad Survival & Liquidity Decay Observatory

> **Built for Long Tail: A CoinGecko API Hackathon on Solana (Analytics, Data & Media Track)**  
> *Live launchpad cohort data powered by [CoinGecko API](https://www.coingecko.com/en/api). On-chain SPL Token & Token-2022 mint authorities decoded live from Solana Mainnet RPC.*

Every week, thousands of tokens launch across Solana's bonding-curve and creator launchpads—**PumpSwap (Pump.fun graduated), Meteora DAMM v2, Raydium LaunchLab, Bags.fm, and LetsBonk.fun**—yet almost no public tool measures **what actually survives**. CohortSol turns CoinGecko's Analyst-tier on-chain megafilter and token security data into a live **Kaplan-Meier statistical survival study**, **Solana Mainnet SPL Mint binary forensics ledger**, and **live embeddable media studio** for crypto journalists, researchers, and newsletter writers.

---

## Live Empirical Findings (Dec 4, 2026 · 193 Solana Pools · Slot `#477,293,217`)

- **Severe Launchpad Attrition**: Across 193 live pools (threshold: `≥ $10K` liquidity & `≥ $5K` 24h volume), global active survival is only **14.0%** (`27/193`).
- **Graduation Depth Dominates**: **PumpSwap** leads with **52.5%** active survival—**3.5× higher** than **Meteora DAMM v2 (15.0%)**—while newly minted pools on **Raydium LaunchLab, Bags.fm, and LetsBonk.fun** suffer near-total first-24h liquidity decay.
- **Contrarian On-Chain Authority Discovery**: Decoding raw 82-byte SPL Token / Token-2022 mint accounts directly on Solana Mainnet RPC proves **100.0%** of sampled launchpad mints have already revoked both Mint & Freeze authorities—showing modern mortality is driven by **whale concentration (`96%–97.5%` Top-10 holders on collapsed pools vs. `18%–31%` on live survivors)** and liquidity flight rather than mint exploits.

---

## Screenshots

### 1. Kaplan-Meier Survival Observatory & Interactive Threshold Controls
Nonparametric Kaplan-Meier survival curves $S(t)$ across 5 Solana launchpads with interactive liquidity/volume threshold presets (`$5K–$50K` TVL, `Any–$25K` 24h vol), survival matrix, and log-log liquidity decay scatter.

![CohortSol Survival Observatory](docs/screenshots/01-survival-observatory.png)

### 2. Solana Mainnet SPL Token & Token-2022 Binary Mint Forensics
Decodes raw 82-byte SPL Mint accounts live via Solana RPC (`getMultipleAccounts`) alongside CoinGecko `/tokens/{mint}/top_holders` whale concentration and `/tokens/{mint}/info` GT Score.

![CohortSol SPL Mint Forensics](docs/screenshots/02-spl-mint-forensics.png)

### 3. Live Embeddable Media Studio (Markdown SVG, `<iframe>`, Research Brief & X Thread)
Writers drop a single Markdown image (`/api/embed/survival.svg?theme=dark|light`) or HTML `<iframe>` (`/embed`) into Substack, Mirror, Ghost, or GitHub—and the survival chart stays live-updated after publishing. Also auto-generates a full Markdown research brief and 5-post X data story thread.

![CohortSol Embed and Media Studio](docs/screenshots/03-embed-media-studio.png)

### 4. Solana Actions (Blinks v2.2.1) & Live CoinGecko / RPC Telemetry Trace
Exposes `/actions.json` and `/api/actions/survival` so readers can inspect live launchpad survival stats as a Solana Blink and serialize a **0-SOL SPL Memo citation transaction** anchoring the SHA-256 study hash on Solana Mainnet.

![CohortSol Solana Blinks and Telemetry](docs/screenshots/04-blinks-and-trace.png)

---

## How CoinGecko API is Used

All CoinGecko Analyst calls run strictly server-side in Next.js Route Handlers with 90-second TTL caching—`COINGECKO_API_KEY` is never exposed to client bundles:

| CoinGecko Analyst Endpoint | Role in CohortSol |
| --- | --- |
| `GET /onchain/pools/megafilter` | Fetches active-tx and newest-created pool strata across 5 Solana launchpad DEXes (`pumpswap`, `meteora-damm-v2`, `raydium-launchlab`, `bags-fm`, `letsbonk-fun`) |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Supplies token security metadata and GeckoTerminal score (`gt_score`) |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | Computes exact Top-10 whale concentration (%) contrasting decayed vs. surviving pools |

**Data Attribution**: Explicit **"Data by CoinGecko API"** attribution appears in the header, footer, interactive charts, standalone embeddable SVGs (`/api/embed/survival.svg`), auto-authored Markdown reports, and Solana Blink descriptions.

---

## How Solana is Used

1. **Direct Solana Mainnet SPL Mint & Token-2022 Binary Decoding (`src/lib/spl-mint-decoder.ts`)**: Batch-fetches raw base64 mint accounts via `getMultipleAccounts` on Solana Mainnet RPC and parses exact byte offsets (`mintAuthorityOption` at `0..4`, `supply` u64 at `36..44`, `decimals` at `44`, `freezeAuthorityOption` at `46..50`, plus `Tokenkeg...` vs `TokenzQd...` Token-2022 program detection).
2. **Solana Actions / Blinks Spec v2.2.1 (`/actions.json` & `/api/actions/survival`)**: Returns Blink metadata with `X-Action-Version: 2.2.1` and `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`, and builds a serialized **0-SOL SPL Memo (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)** transaction with live Mainnet blockhash timestamping the SHA-256 study digest on-chain.
3. **Solscan Direct Verification**: Every token row links directly to its SPL Mint account on Solscan.

---

## Local Setup & Verification

```bash
# 1. Clone and install
git clone https://github.com/ztc3660507/cohortsol-solana.git
cd cohortsol-solana
npm install

# 2. Configure environment (copy .env.example -> .env; never commit .env!)
cp .env.example .env
# Set COINGECKO_API_KEY=<your_coingecko_analyst_or_pro_key>
# Without a key, CohortSol gracefully boots in labeled "Snapshot Replay" mode
# using our captured live Dec 4, 2026 CoinGecko + Solana RPC cohort snapshot.

# 3. Run statistical & binary decoder unit tests (7/7 Vitest)
npm test

# 4. Run development server
npm run dev
# Open http://localhost:3045
```

---

## License

MIT © 2026 CohortSol Contributors. Market data by [CoinGecko API](https://www.coingecko.com/en/api).
