import React from "react";
import { fetchSolanaLaunchpadCohorts } from "@/lib/coingecko-cohorts";
import { buildSurvivalStudy } from "@/lib/survival-math";

export const dynamic = "force-dynamic";

export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<{ minLiq?: string; minVol?: string }>;
}) {
  const sp = await searchParams;
  const minLiq = Math.max(1000, Number(sp.minLiq || 10000));
  const minVol = Math.max(0, Number(sp.minVol || 5000));
  const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
  const study = buildSurvivalStudy({
    mode,
    capturedAt,
    solanaSlot,
    pools,
    minLiquidityUsd: minLiq,
    minVolume24hUsd: minVol,
  });

  const svgUrl = `/api/embed/survival.svg?minLiq=${minLiq}&minVol=${minVol}&theme=dark`;

  return (
    <div className="min-h-screen bg-[#090C17] p-3 text-slate-100">
      <img
        src={svgUrl}
        alt="CohortSol Solana Launchpad Survival Chart"
        className="mx-auto w-full max-w-[840px] rounded-xl"
      />
      <div className="mx-auto mt-2 flex max-w-[840px] items-center justify-between text-[11px] text-slate-400">
        <span>
          {study.totalAlivePools}/{study.totalPoolsAnalyzed} alive · Leader:{" "}
          {study.leader?.meta.shortLabel} ({study.leader?.overallSurvivalPct.toFixed(1)}%)
        </span>
        <span>Data by CoinGecko API · CohortSol</span>
      </div>
    </div>
  );
}
