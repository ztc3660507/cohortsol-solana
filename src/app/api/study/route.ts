import { NextRequest, NextResponse } from "next/server";
import {
  fetchSolanaLaunchpadCohorts,
  getRecentTraces,
} from "@/lib/coingecko-cohorts";
import { buildSurvivalStudy } from "@/lib/survival-math";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const minLiquidityUsd = Math.max(1000, Number(sp.get("minLiq") || 10000));
    const minVolume24hUsd = Math.max(0, Number(sp.get("minVol") || 5000));

    const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
    const study = buildSurvivalStudy({
      mode,
      capturedAt,
      solanaSlot,
      pools,
      minLiquidityUsd,
      minVolume24hUsd,
    });

    return NextResponse.json({
      study,
      traces: getRecentTraces(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute study" },
      { status: 500 }
    );
  }
}
