import type {
  CohortPoolRecord,
  KmCurvePoint,
  LaunchpadCohortStats,
  LaunchpadId,
  LaunchpadMeta,
  SurvivalStudyResult,
} from "./types";

export const LAUNCHPADS: LaunchpadMeta[] = [
  {
    id: "pumpswap",
    label: "PumpSwap (Pump.fun Graduated)",
    shortLabel: "PumpSwap",
    color: "#38BDF8", // Electric Sky
    description: "Post-bonding graduated AMM pools from Pump.fun.",
  },
  {
    id: "meteora-damm-v2",
    label: "Meteora DAMM v2",
    shortLabel: "Meteora DAMM",
    color: "#8B5CF6", // Signal Violet
    description: "Meteora Dynamic AMM v2 launchpad & DBC migrations.",
  },
  {
    id: "raydium-launchlab",
    label: "Raydium LaunchLab",
    shortLabel: "LaunchLab",
    color: "#FBBF24", // Editorial Gold
    description: "Raydium native bonding-curve launchpad pools.",
  },
  {
    id: "bags-fm",
    label: "Bags.fm",
    shortLabel: "Bags.fm",
    color: "#F472B6", // Orchid Pink
    description: "Social creator token launchpad pools on Solana.",
  },
  {
    id: "letsbonk-fun",
    label: "LetsBonk.fun",
    shortLabel: "LetsBonk",
    color: "#FB7185", // Coral Hazard
    description: "BONK-ecosystem launchpad token cohorts.",
  },
];

export const KM_HORIZONS: Array<{ hours: number; label: string }> = [
  { hours: 0, label: "Launch" },
  { hours: 1, label: "1h" },
  { hours: 3, label: "3h" },
  { hours: 6, label: "6h" },
  { hours: 12, label: "12h" },
  { hours: 24, label: "24h" },
  { hours: 72, label: "3d" },
  { hours: 168, label: "7d" },
  { hours: 336, label: "14d" },
  { hours: 720, label: "30d" },
];

export function isPoolAlive(
  pool: Pick<CohortPoolRecord, "reserveUsd" | "volume24hUsd">,
  minLiquidityUsd: number,
  minVolume24hUsd: number
): boolean {
  return pool.reserveUsd >= minLiquidityUsd && pool.volume24hUsd >= minVolume24hUsd;
}

/**
 * Nonparametric Kaplan-Meier approximation from a single DEX snapshot of pool status.
 * Under a one-way failure model, below-threshold pools are left-censored at `ageHours`
 * (failure occurred by that age), and active pools are right-censored at `ageHours`.
 * The product-limit curve uses observed ages as upper bounds on unknown failure times.
 */
export function computeKaplanMeierCurve(
  pools: CohortPoolRecord[],
  minLiquidityUsd: number,
  minVolume24hUsd: number
): { curve: KmCurvePoint[]; medianHalfLifeHours: number | null } {
  if (!pools.length) {
    return {
      curve: KM_HORIZONS.map((h) => ({
        horizonHours: h.hours,
        label: h.label,
        survivalRatePct: 100,
        atRiskCount: 0,
        failedCount: 0,
      })),
      medianHalfLifeHours: null,
    };
  }

  // Sort all observations by observed age ascending
  const obs = pools
    .map((p) => ({
      ageHours: Math.max(0.05, p.ageHours),
      failed: !isPoolAlive(p, minLiquidityUsd, minVolume24hUsd),
    }))
    .sort((a, b) => a.ageHours - b.ageHours);

  // Build the step-function jump table at distinct imputed failure times.
  const eventTimes = Array.from(
    new Set(obs.filter((o) => o.failed).map((o) => o.ageHours))
  ).sort((a, b) => a - b);

  let surv = 1.0;
  let medianHalfLifeHours: number | null = null;
  const steps: Array<{ time: number; surv: number }> = [{ time: 0, surv: 1.0 }];

  for (const t of eventTimes) {
    const nAtRisk = obs.filter((o) => o.ageHours >= t).length;
    const dFailed = obs.filter((o) => o.failed && o.ageHours === t).length;
    if (nAtRisk > 0) {
      surv = surv * (1 - dFailed / nAtRisk);
      if (medianHalfLifeHours === null && surv <= 0.5) {
        medianHalfLifeHours = t;
      }
      steps.push({ time: t, surv });
    }
  }

  function evalSurvAt(h: number): number {
    let val = 1.0;
    for (const st of steps) {
      if (st.time <= h) val = st.surv;
      else break;
    }
    return Math.max(0, Math.min(100, val * 100));
  }

  const curve: KmCurvePoint[] = KM_HORIZONS.map((h) => ({
    horizonHours: h.hours,
    label: h.label,
    survivalRatePct: h.hours === 0 ? 100 : evalSurvAt(h.hours),
    atRiskCount: obs.filter((o) => o.ageHours >= h.hours).length,
    failedCount: obs.filter((o) => o.failed && o.ageHours <= h.hours).length,
  }));

  return { curve, medianHalfLifeHours };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

export function buildSurvivalStudy(params: {
  mode: "live" | "snapshot-replay";
  capturedAt?: string;
  solanaSlot: number;
  pools: CohortPoolRecord[];
  minLiquidityUsd?: number;
  minVolume24hUsd?: number;
}): SurvivalStudyResult {
  const minLiquidityUsd = params.minLiquidityUsd ?? 10_000;
  const minVolume24hUsd = params.minVolume24hUsd ?? 5_000;
  const { pools, mode, solanaSlot } = params;

  const byPad = new Map<LaunchpadId, CohortPoolRecord[]>();
  for (const meta of LAUNCHPADS) byPad.set(meta.id, []);
  for (const p of pools) {
    const arr = byPad.get(p.launchpadId);
    if (arr) arr.push(p);
  }

  const cohorts: LaunchpadCohortStats[] = LAUNCHPADS.map((meta) => {
    const list = byPad.get(meta.id) ?? [];
    const alive = list.filter((p) =>
      isPoolAlive(p, minLiquidityUsd, minVolume24hUsd)
    );
    const liqOnly = list.filter((p) => p.reserveUsd >= minLiquidityUsd);
    const { curve, medianHalfLifeHours } = computeKaplanMeierCurve(
      list,
      minLiquidityUsd,
      minVolume24hUsd
    );

    const verifiedMints = list.filter((p) => p.mintState?.verified);
    const renouncedMintCount = verifiedMints.filter(
      (p) => !p.mintState?.mintAuthorityActive
    ).length;
    const renouncedFreezeCount = verifiedMints.filter(
      (p) => !p.mintState?.freezeAuthorityActive
    ).length;
    const token2022Count = verifiedMints.filter(
      (p) => p.mintState?.program === "token-2022"
    ).length;

    const surv24 =
      curve.find((c) => c.horizonHours === 24)?.survivalRatePct ?? 0;
    const surv7d =
      curve.find((c) => c.horizonHours === 168)?.survivalRatePct ?? 0;

    return {
      meta,
      sampleSize: list.length,
      aliveCount: alive.length,
      liqOnlyAliveCount: liqOnly.length,
      overallSurvivalPct: list.length ? (alive.length / list.length) * 100 : 0,
      liqOnlySurvivalPct: list.length ? (liqOnly.length / list.length) * 100 : 0,
      survival24hPct: surv24,
      survival7dPct: surv7d,
      medianHalfLifeHours,
      medianAgeHours: median(list.map((p) => p.ageHours)),
      maxSurvivorAgeDays:
        alive.length > 0
          ? Math.max(...alive.map((p) => p.ageHours)) / 24
          : 0,
      totalLiquidityUsd: list.reduce((a, b) => a + b.reserveUsd, 0),
      totalVolume24hUsd: list.reduce((a, b) => a + b.volume24hUsd, 0),
      renouncedMintPct: verifiedMints.length
        ? (renouncedMintCount / verifiedMints.length) * 100
        : 0,
      renouncedFreezePct: verifiedMints.length
        ? (renouncedFreezeCount / verifiedMints.length) * 100
        : 0,
      token2022Pct: verifiedMints.length
        ? (token2022Count / verifiedMints.length) * 100
        : 0,
      kmCurve: curve,
    };
  }).sort((a, b) => b.overallSurvivalPct - a.overallSurvivalPct);

  const totalPoolsAnalyzed = pools.length;
  const totalAlivePools = pools.filter((p) =>
    isPoolAlive(p, minLiquidityUsd, minVolume24hUsd)
  ).length;
  const globalSurvivalPct = totalPoolsAnalyzed
    ? (totalAlivePools / totalPoolsAnalyzed) * 100
    : 0;

  const verifiedAll = pools.filter((p) => p.mintState?.verified);
  const globalRenouncedPct = verifiedAll.length
    ? (verifiedAll.filter(
        (p) =>
          !p.mintState?.mintAuthorityActive &&
          !p.mintState?.freezeAuthorityActive
      ).length /
        verifiedAll.length) *
      100
    : 0;

  const leader = cohorts[0] ?? null;
  const runnerUp = cohorts[1] ?? null;
  const laggard = cohorts[cohorts.length - 1] ?? null;
  const isReplay = mode === "snapshot-replay";
  const generatedAt = new Date().toISOString();
  const capturedAt = params.capturedAt || (isReplay ? undefined : generatedAt);
  const dateStr = capturedAt?.slice(0, 10);
  const replayLabel = dateStr ? `Snapshot Replay (${dateStr})` : "Snapshot Replay";
  const poolSample = isReplay
    ? `${totalPoolsAnalyzed} Solana launchpad pools in ${replayLabel}`
    : `${totalPoolsAnalyzed} live Solana launchpad pools`;
  const authorityFinding = verifiedAll.length
    ? `${globalRenouncedPct.toFixed(1)}% of ${verifiedAll.length} pools with verified mint data had both mint and freeze authorities disabled`
    : "No pools had verified mint data";
  const oldestActivePool = leader?.aliveCount
    ? ` Its oldest active pool was ${leader.maxSurvivorAgeDays.toFixed(1)} days old at observation.`
    : "";
  const venueComparison = laggard?.sampleSize
    ? ` ${laggard.meta.shortLabel} had ${laggard.overallSurvivalPct.toFixed(1)}% of sampled pools meet the same thresholds.`
    : "";
  const activityFinding = leader?.sampleSize
    ? `${leader.meta.shortLabel} had ${leader.overallSurvivalPct.toFixed(1)}% of sampled pools meet both thresholds.${oldestActivePool}${venueComparison}`
    : `No sampled pools met both thresholds.${venueComparison}`;

  const liftText =
    leader && runnerUp && runnerUp.overallSurvivalPct > 0
      ? `${(leader.overallSurvivalPct / runnerUp.overallSurvivalPct).toFixed(1)}x the active share of ${runnerUp.meta.shortLabel} (${runnerUp.overallSurvivalPct.toFixed(1)}%)`
      : leader && runnerUp
      ? `compared with ${runnerUp.meta.shortLabel} (${runnerUp.overallSurvivalPct.toFixed(1)}%)`
      : "";

  const headlineInsight = leader && totalPoolsAnalyzed > 0
    ? `Across ${poolSample} (threshold: ≥$${(
        minLiquidityUsd / 1000
      ).toFixed(0)}K TVL & ≥$${(minVolume24hUsd / 1000).toFixed(
        0
      )}K 24h vol), ${leader.meta.shortLabel} leads with ${leader.overallSurvivalPct.toFixed(
        1
      )}% active survival, ${liftText}. ${authorityFinding}.`
    : isReplay ? `No pools analyzed in ${replayLabel}.` : "No pools analyzed.";

  const markdownReport = `# Solana Launchpad Liquidity Survival Report ${isReplay ? `· ${replayLabel}` : `(${dateStr})`}

> **Key Finding:** ${headlineInsight}  
> *Data by CoinGecko Analyst API (\`/onchain/pools/megafilter\`) & Solana Mainnet RPC SPL Mint Binary Decoding (Slot #${solanaSlot.toLocaleString()}).*

**Methodology.** Cross-sectional Kaplan-Meier approximation with below-threshold pools left-censored at their observed age (used as the imputed failure time) and active pools right-censored at their observed age.

## Cohort Survival Matrix (Threshold: ≥$${minLiquidityUsd.toLocaleString()} Liquidity & ≥$${minVolume24hUsd.toLocaleString()} 24h Volume)

| Launchpad | Sample (n) | Active Survival | 24h KM Rate | Median Half-Life | Mint Revoked | Freeze Revoked | Total 24h Vol |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${cohorts
  .map(
    (c) =>
      `| **${c.meta.shortLabel}** | ${c.sampleSize} | **${c.overallSurvivalPct.toFixed(
        1
      )}%** (${c.aliveCount}/${c.sampleSize}) | ${c.survival24hPct.toFixed(
        1
      )}% | ${
        c.medianHalfLifeHours != null
          ? `${c.medianHalfLifeHours.toFixed(1)}h`
          : ">30d"
      } | ${c.renouncedMintPct.toFixed(0)}% | ${c.renouncedFreezePct.toFixed(
        0
      )}% | $${(c.totalVolume24hUsd / 1e6).toFixed(2)}M |`
  )
  .join("\n")}

## Editorial Takeaways
1. **Pool activity.** ${activityFinding}
2. **On-chain authorities.** ${authorityFinding}. Determining why pools fell below the thresholds would require pool-level histories.

*${isReplay ? "Snapshot Replay" : "Live"} embeddable chart & methodology powered by CohortSol · Data by CoinGecko API.*`;

  const threadIntro = isReplay
    ? `${replayLabel} uses a bundled @coingecko_api snapshot of ${totalPoolsAnalyzed} Solana launchpad pools for a Kaplan-Meier approximation.`
    : `We ran a live Kaplan-Meier survival study (${dateStr}) across ${totalPoolsAnalyzed} Solana launchpad pools using @coingecko_api megafilter.`;
  const xThread = [
    `1/5 ${threadIntro}\n\nThreshold: ≥$${(
      minLiquidityUsd / 1000
    ).toFixed(0)}K TVL & ≥$${(minVolume24hUsd / 1000).toFixed(
      0
    )}K 24h volume.\n\n${globalSurvivalPct.toFixed(1)}% of sampled pools met both thresholds.`,
    `2/5 The Launchpad Survival Leaderboard:\n${cohorts
      .map(
        (c, i) =>
          `${i + 1}. ${c.meta.shortLabel}: ${c.overallSurvivalPct.toFixed(
            1
          )}% active (${c.aliveCount}/${c.sampleSize}) · $${(
            c.totalVolume24hUsd / 1e6
          ).toFixed(2)}M 24h vol`
      )
      .join("\n")}`,
    `3/5 ${activityFinding}`,
    `4/5 ${authorityFinding} (Solana slot #${solanaSlot.toLocaleString()}). Pool histories are needed to explain below-threshold activity.`,
    `5/5 Embed the ${isReplay ? "Snapshot Replay" : "live-updating"} Kaplan-Meier SVG chart in Substack, Mirror, or Markdown. Data by CoinGecko API & Solana RPC.\n\nExplore the observatory & Solana Blink on CohortSol.`,
  ];

  return {
    generatedAt,
    mode,
    capturedAt,
    solanaSlot,
    minLiquidityUsd,
    minVolume24hUsd,
    totalPoolsAnalyzed,
    totalAlivePools,
    globalSurvivalPct,
    globalRenouncedPct,
    leader,
    cohorts,
    pools,
    headlineInsight,
    markdownReport,
    xThread,
  };
}
