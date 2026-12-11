# CohortSol — Solana Launchpad Survival & Liquidity Decay Observatory

> **Built for Long Tail: A CoinGecko API Hackathon on Solana (Analytics, Data & Media Track)**  
> *Live launchpad cohort data powered by [CoinGecko API](https://www.coingecko.com/en/api). On-chain SPL Token & Token-2022 mint authorities decoded live from Solana Mainnet RPC.*

Every week, thousands of tokens launch across Solana's bonding-curve and creator launchpads—**PumpSwap (Pump.fun graduated), Meteora DAMM v2, Raydium LaunchLab, Bags.fm, and LetsBonk.fun**—yet almost no public tool measures **what actually survives**. CohortSol turns CoinGecko's Analyst-tier on-chain megafilter and token security data into a live **Kaplan-Meier statistical survival study**, **Solana Mainnet SPL Mint binary forensics ledger**, and **live embeddable media studio** for crypto journalists, researchers, and newsletter writers.

---

## Live Empirical Findings (Dec 4, 2026 · 193 Solana Pools · Slot `#477,292,720`)

- **Global active survival** was **13.5%** (`26/193`) in the bundled Snapshot Replay at the default thresholds of `≥$10K` liquidity and `≥$5K` in 24h volume.
- **PumpSwap** had **50.0%** active survival (`20/40`), **3.3×** the rate of **Meteora DAMM v2** at **15.0%** (`6/40`). **Raydium LaunchLab** (`0/40`), **Bags.fm** (`0/36`), and **LetsBonk.fun** (`0/37`) had zero pools meet both thresholds.
- **On-chain mint authority** checks found both mint and freeze authorities revoked in **100.0%** of verified pool records (`193/193`). Among the pools with holder data, the top 10 holders accounted for `43.5%–99.1%` in five below-threshold pools and `0.5%–31.3%` in five active pools.

(The live UI screenshots below were taken about 3 minutes later at Slot `#477,293,217`, with `27/193` active pools (`14.0%`) and `52.5%` active on PumpSwap.)

### Statistical Methodology Note

A single DEX snapshot records pool status at the observed age (`ageHours`), leaving historical exit times unknown. Under a one-way failure model, below-threshold pools are left-censored (failure at or before the observed age) and active pools are right-censored at that age. The nonparametric Kaplan–Meier curve approximates survival from this cross-section by assigning each failure to its observed age, the upper bound on its failure time.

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
