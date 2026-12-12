import { decodeSplMintsBatch } from "./spl-mint-decoder";
import { LAUNCHPADS } from "./survival-math";
import type {
  ApiTraceEntry,
  CohortPoolRecord,
  LaunchpadId,
} from "./types";
import snapshotData from "@/data/cohort-snapshot.json";

const CG_BASE = "https://pro-api.coingecko.com/api/v3";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const traceBuffer: ApiTraceEntry[] = [];

function recordTrace(entry: ApiTraceEntry) {
  traceBuffer.unshift(entry);
  if (traceBuffer.length > 40) traceBuffer.pop();
}

export function getRecentTraces(): ApiTraceEntry[] {
  return traceBuffer.slice(0, 25);
}

export function hasLiveApiKey(): boolean {
  const k = process.env.COINGECKO_API_KEY?.trim();
  return Boolean(k && k !== "your_coingecko_pro_api_key_here");
}

async function cgFetch<T>(
  path: string,
  ttlMs = 90_000
): Promise<{ data: T; cached: boolean }> {
  const now = Date.now();
  const hit = cache.get(path) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    recordTrace({
      source: "coingecko-analyst",
      endpoint: path,
      status: 200,
      latencyMs: 1,
      cached: true,
      timestamp: new Date().toISOString(),
    });
    return { data: hit.value, cached: true };
  }

  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) throw new Error("COINGECKO_API_KEY missing");

  const t0 = Date.now();
  const res = await fetch(`${CG_BASE}${path}`, {
    headers: {
      "x-cg-pro-api-key": key,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(18_000),
  });
  const latencyMs = Date.now() - t0;

  recordTrace({
    source: "coingecko-analyst",
    endpoint: path,
    status: res.status,
    latencyMs,
    cached: false,
    timestamp: new Date().toISOString(),
  });

  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status} on ${path}`);
  const data = (await res.json()) as T;
  cache.set(path, { value: data, expiresAt: now + ttlMs });
  return { data, cached: false };
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

interface RawPool {
  id: string;
  attributes: Record<string, unknown>;
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
  };
}

/**
 * Fetches live Solana launchpad cohorts across all 5 launchpads using CoinGecko Analyst
 * `/onchain/pools/megafilter` (both active-tx and newest-created strata) + live Solana
 * Mainnet SPL Token / Token-2022 binary mint decoding.
 */
export async function fetchSolanaLaunchpadCohorts(): Promise<{
  mode: "live" | "snapshot-replay";
  capturedAt: string;
  solanaSlot: number;
  pools: CohortPoolRecord[];
}> {
  if (!hasLiveApiKey()) {
    recordTrace({
      source: "snapshot-replay",
      endpoint: "/onchain/pools/megafilter (5 launchpads replay snapshot)",
      status: 200,
      latencyMs: 2,
      cached: true,
      timestamp: new Date().toISOString(),
    });
    const snap = snapshotData as unknown as {
      solanaSlot: number;
      pools: CohortPoolRecord[];
    };
    return {
      mode: "snapshot-replay",
      capturedAt: snapshotData.capturedAt,
      solanaSlot: snap.solanaSlot,
      pools: snap.pools,
    };
  }

  const nowMs = Date.now();
  const combined: CohortPoolRecord[] = [];

  await Promise.all(
    LAUNCHPADS.map(async (pad) => {
      const [activeRes, newestRes] = await Promise.allSettled([
        cgFetch<{ data: RawPool[] }>(
          `/onchain/pools/megafilter?networks=solana&dexes=${pad.id}&sort=h24_tx_count_desc&page=1`,
          90_000
        ),
        cgFetch<{ data: RawPool[] }>(
          `/onchain/pools/megafilter?networks=solana&dexes=${pad.id}&sort=pool_created_at_desc&page=1`,
          90_000
        ),
      ]);

      const rawMap = new Map<string, RawPool>();
      for (const r of [activeRes, newestRes]) {
        if (r.status === "fulfilled") {
          for (const item of r.value.data.data ?? []) {
            rawMap.set(item.id, item);
          }
        }
      }

      for (const item of rawMap.values()) {
        const a = item.attributes;
        const name = String(a.name ?? "TOKEN / SOL");
        const [symA, symB] = name.split("/").map((s) => s.trim());
        const baseMint = (
          item.relationships?.base_token?.data?.id ?? ""
        ).replace(/^solana_/, "");

        const createdAt = (a.pool_created_at as string) || null;
        let ageHours = 12;
        if (createdAt) {
          const dt = Date.parse(createdAt);
          if (Number.isFinite(dt)) {
            ageHours = Math.max(0.1, (nowMs - dt) / 3_600_000);
          }
        }

        const volObj = (a.volume_usd as Record<string, unknown>) ?? {};
        const chgObj = (a.price_change_percentage as Record<string, unknown>) ?? {};
        const txn24 =
          ((a.transactions as Record<string, Record<string, unknown>>)?.h24) ?? {};
        const buys24h = num(txn24.buys);
        const sells24h = num(txn24.sells);

        combined.push({
          poolAddress: String(a.address ?? item.id.replace(/^solana_/, "")),
          launchpadId: pad.id as LaunchpadId,
          name,
          baseSymbol: symA || "TOKEN",
          baseMint,
          quoteSymbol: symB || "SOL",
          createdAt,
          ageHours,
          priceUsd: num(a.base_token_price_usd),
          priceChange24hPct: num(chgObj.h24),
          reserveUsd: num(a.reserve_in_usd),
          volume24hUsd: num(volObj.h24),
          fdvUsd: num(a.fdv_usd),
          txns24h: buys24h + sells24h,
          buys24h,
          sells24h,
          uniqueTraders24h: num(txn24.unique_traders),
          gtScore: null,
          top10HolderPct: null,
        });
      }
    })
  );

  // Batch decode all unique SPL Token / Token-2022 mint accounts directly on Solana Mainnet RPC
  let solanaSlot = 0;
  try {
    const t0 = Date.now();
    const mints = combined.map((p) => p.baseMint).filter(Boolean);
    const { slot, decoded } = await decodeSplMintsBatch(mints);
    solanaSlot = slot;
    recordTrace({
      source: "solana-mainnet-rpc",
      endpoint: `getMultipleAccounts (${Object.keys(decoded).length} SPL / Token-2022 mints decoded)`,
      status: 200,
      latencyMs: Date.now() - t0,
      cached: false,
      timestamp: new Date().toISOString(),
    });
    for (const p of combined) {
      if (decoded[p.baseMint]) p.mintState = decoded[p.baseMint];
    }
  } catch {
    // Graceful degradation
  }

  // Enrich top 12 highest-volume pools with CoinGecko Analyst /tokens/{mint}/info & /top_holders
  const topForSecurity = [...combined]
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 10);

  await Promise.allSettled(
    topForSecurity.map(async (p) => {
      if (!p.baseMint) return;
      const [infoRes, holdRes] = await Promise.allSettled([
        cgFetch<{ data: { attributes: { gt_score?: number } } }>(
          `/onchain/networks/solana/tokens/${p.baseMint}/info`,
          180_000
        ),
        cgFetch<{
          data: { attributes: { holders?: Array<{ percentage?: string }> } };
        }>(
          `/onchain/networks/solana/tokens/${p.baseMint}/top_holders`,
          180_000
        ),
      ]);
      if (infoRes.status === "fulfilled") {
        const s = infoRes.value.data.data?.attributes?.gt_score;
        if (typeof s === "number") p.gtScore = s;
      }
      if (holdRes.status === "fulfilled") {
        const holders = holdRes.value.data.data?.attributes?.holders ?? [];
        const top10 = holders
          .slice(0, 10)
          .reduce((acc, h) => acc + num(h.percentage), 0);
        if (top10 > 0) p.top10HolderPct = Math.min(100, top10);
      }
    })
  );

  return { mode: "live", capturedAt: new Date(nowMs).toISOString(), solanaSlot, pools: combined };
}
