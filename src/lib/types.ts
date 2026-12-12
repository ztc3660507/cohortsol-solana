export type LaunchpadId =
  | "pumpswap"
  | "raydium-launchlab"
  | "meteora-damm-v2"
  | "bags-fm"
  | "letsbonk-fun";

export interface LaunchpadMeta {
  id: LaunchpadId;
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export interface SplMintDecodedState {
  verified: boolean;
  slot: number;
  program: "spl-token" | "token-2022" | "unknown";
  mintAuthorityActive: boolean;
  freezeAuthorityActive: boolean;
  decimals: number;
  supplyFormatted: number;
  safetyTier: "renounced" | "mint-risk" | "freeze-risk" | "dual-risk";
}

export interface CohortPoolRecord {
  poolAddress: string;
  launchpadId: LaunchpadId;
  name: string;
  baseSymbol: string;
  baseMint: string;
  quoteSymbol: string;
  createdAt: string | null;
  ageHours: number;
  priceUsd: number;
  priceChange24hPct: number;
  reserveUsd: number;
  volume24hUsd: number;
  fdvUsd: number;
  txns24h: number;
  buys24h: number;
  sells24h: number;
  uniqueTraders24h: number;
  gtScore: number | null;
  top10HolderPct: number | null;
  mintState?: SplMintDecodedState;
}

export interface KmCurvePoint {
  horizonHours: number;
  label: string;
  survivalRatePct: number;
  atRiskCount: number;
  failedCount: number;
}

export interface LaunchpadCohortStats {
  meta: LaunchpadMeta;
  sampleSize: number;
  aliveCount: number;
  liqOnlyAliveCount: number;
  overallSurvivalPct: number;
  liqOnlySurvivalPct: number;
  survival24hPct: number;
  survival7dPct: number;
  medianHalfLifeHours: number | null;
  medianAgeHours: number;
  maxSurvivorAgeDays: number;
  totalLiquidityUsd: number;
  totalVolume24hUsd: number;
  renouncedMintPct: number;
  renouncedFreezePct: number;
  token2022Pct: number;
  kmCurve: KmCurvePoint[];
}

export interface SurvivalStudyResult {
  generatedAt: string;
  mode: "live" | "snapshot-replay";
  capturedAt?: string;
  solanaSlot: number;
  minLiquidityUsd: number;
  minVolume24hUsd: number;
  totalPoolsAnalyzed: number;
  totalAlivePools: number;
  globalSurvivalPct: number;
  globalRenouncedPct: number;
  leader: LaunchpadCohortStats | null;
  cohorts: LaunchpadCohortStats[];
  pools: CohortPoolRecord[];
  headlineInsight: string;
  markdownReport: string;
  xThread: string[];
}

export interface ApiTraceEntry {
  source: "coingecko-analyst" | "solana-mainnet-rpc" | "snapshot-replay";
  endpoint: string;
  status: number;
  latencyMs: number;
  cached: boolean;
  timestamp: string;
}
