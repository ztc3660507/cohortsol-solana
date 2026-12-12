import { NextRequest, NextResponse } from "next/server";
import { fetchSolanaLaunchpadCohorts } from "@/lib/coingecko-cohorts";
import { renderEmbedSurvivalSvg } from "@/lib/embed-svg";
import { buildSurvivalStudy } from "@/lib/survival-math";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const minLiquidityUsd = Math.max(1000, Number(sp.get("minLiq") || 10000));
    const minVolume24hUsd = Math.max(0, Number(sp.get("minVol") || 5000));
    const theme = sp.get("theme") === "light" ? "light" : "dark";

    const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
    const study = buildSurvivalStudy({
      mode,
      capturedAt,
      solanaSlot,
      pools,
      minLiquidityUsd,
      minVolume24hUsd,
    });

    const svg = renderEmbedSurvivalSvg(study, theme);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "SVG render failed" },
      { status: 500 }
    );
  }
}
